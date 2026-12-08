"""Celery application (I-BACKEND: guard-before-third-party + Agent tasks).

Worker and beat both load this module; it refuses unsupported Python before
the Celery or pydantic (via `app.config`) imports.  Agent dispatch/index/
turn/retention tasks are registered here so every core worker role loads them.
This is the sole application entry point (`-A app.tasks.celery_app`); the
named-queue/route/bounded-delivery contract is installed by
`app.tasks.topology.configure_celery_topology` (Task 6A).
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from check_python_version import require_supported_python

require_supported_python()

from celery import Celery
from app.config import settings
from app.tasks.topology import configure_celery_topology

celery_app = Celery("ontexus",
                    broker=settings.redis_url,
                    backend=settings.redis_url,
                    include=[
                        "app.tasks.extraction",
                        "app.tasks.audit",
                        "app.tasks.agent_dispatch",
                        "app.tasks.agent_index",
                        "app.tasks.agent_turn",
                        "app.tasks.agent_retention",
                        "app.tasks.agent_memory",
                        "app.tasks.agent_memory_extraction",
                        "app.tasks.agent_memory_vector",
                        # v2 pipeline / mapping / connection sync tasks
                        "app.tasks.v2.pipeline_run",
                        "app.tasks.v2.mapping_apply",
                        "app.tasks.v2.connection_sync",
                        # Task 7: persisted schedule dispatch + run-ID-only refresh tasks
                        "app.tasks.v2.refresh_tasks",
                    ])

# 注册全部 ORM 模型 — worker 子进程只加载任务模块, 若 v2 Connection 等模型未
# 导入, 持有外键的 Dataset flush 会报 NoReferencedTableError (找不到 v2_connections)。
from app.models import load_all_models  # noqa: E402

load_all_models()

# Task 6A: named queues/routes, task_default_queue, worker prefetch, task
# events, and refresh-only late-ack/redelivery/time-bound annotations.
configure_celery_topology(celery_app)

# broker 不可用时快速失败 (默认会长时间重试, 导致 API 请求阻塞)
celery_app.conf.task_publish_retry = False
celery_app.conf.broker_connection_timeout = 3

# beat: 定期把 pending 的 Agent Turn dispatch outbox 投递到 broker, 由
# agent.turn_execute 的 claim CAS 消费 (无 broker 时行保持 pending 重试)
celery_app.conf.beat_schedule = {
    "agent-dispatch-publish": {
        "task": "agent.dispatch_publish",
        "schedule": 2.0,
    },
    "agent-memory-summary-sweep": {
        "task": "agent.memory_summary_sweep",
        "schedule": 60.0,
    },
    "agent-memory-extraction-sweep": {
        "task": "agent.memory_extraction_sweep",
        "schedule": 60.0,
    },
    "agent-memory-vector-sweep": {
        "task": "agent.memory_vector_sweep",
        "schedule": 60.0,
    },
    # Task 7: publish every due persisted RefreshSchedule's run to the
    # broker on a short fixed interval. Dynamic (per-schedule) cadence stays
    # in refresh_schedules/next_due_at, not as untracked beat entries.
    "refresh-schedule-dispatch": {
        "task": "refresh.dispatch_due_schedules",
        "schedule": 15.0,
    },
}


def has_worker_for_queue(queue_name: str, timeout: float = 0.5) -> bool:
    """Return True iff at least one live Celery worker is consuming `queue_name`."""
    try:
        queues_by_worker = celery_app.control.inspect(timeout=timeout).active_queues() or {}
        for queues in queues_by_worker.values():
            if any(isinstance(q, dict) and q.get("name") == queue_name for q in (queues or [])):
                return True
        return False
    except Exception:
        return False


def dispatch_or_run_in_thread(celery_task, *args, queue_name: str | None = None, logger=None) -> str:
    """Enqueue to Celery only when an active worker consumes the target queue; otherwise run in a daemon thread.

    Prevents tasks from staying permanently `queued` in Redis when the broker is up
    but no Celery worker is running for that queue. Returns `"celery"` or `"thread"`.
    """
    import threading
    from app.tasks.topology import TASK_ROUTES

    task_name = getattr(celery_task, "name", str(celery_task))
    target_queue = queue_name or (TASK_ROUTES.get(task_name) or {}).get("queue")
    if target_queue and has_worker_for_queue(target_queue):
        try:
            celery_task.delay(*args)
            return "celery"
        except Exception:
            if logger is not None:
                logger.warning(
                    "Celery enqueue failed for %s (queue=%s); falling back to local thread",
                    task_name, target_queue, exc_info=True,
                )
    elif logger is not None:
        logger.warning(
            "No active Celery worker consuming queue %r for %s; falling back to local thread",
            target_queue, task_name,
        )

    def _run_local():
        try:
            celery_task(*args)
        except Exception:
            if logger is not None:
                logger.exception("Local background execution failed for %s", task_name)

    threading.Thread(target=_run_local, daemon=True).start()
    return "thread"
