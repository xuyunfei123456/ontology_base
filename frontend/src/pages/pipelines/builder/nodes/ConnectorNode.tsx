import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Database, Loader2, CheckCircle, XCircle } from 'lucide-react'

const STATUS_ICON: Record<string, React.ReactNode> = {
  running: <Loader2 size={11} className="text-brand-6 animate-spin" />,
  success: <CheckCircle size={11} className="text-green-500" />,
  failed: <XCircle size={11} className="text-red-500" />,
}

function ConnectorNode({ data, selected }: NodeProps) {
  const { t } = useTranslation()
  const label = (data.label as string) || t('pipelineBuilder.node_connector')
  const status = (data.status as string) || 'idle'

  return (
    <div className={`px-3 py-2 rounded-xl border-2 shadow-sm bg-white text-xs min-w-[120px] relative ${
      selected ? 'border-brand-6 ring-2 ring-brand-6/25' :
      status === 'running' ? 'border-brand-5 ring-2 ring-blue-100' :
      status === 'success' ? 'border-green-400' :
      status === 'failed' ? 'border-red-400' :
      'border-brand-6/40'
    }`}>
      {/* 状态角标 */}
      {status !== 'idle' && (
        <div className="absolute -top-2 -right-2 bg-white rounded-full p-0.5 shadow-sm">
          {STATUS_ICON[status]}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!bg-brand-6 !w-2 !h-2" />
      <div className="flex items-center gap-1.5">
        <Database size={13} className="text-brand-6" />
        <span className="font-medium text-brand-7">{label}</span>
      </div>
      <p className="text-gray-400 mt-0.5">{t('pipelineBuilder.node_connector')}</p>
    </div>
  )
}

export default memo(ConnectorNode)
