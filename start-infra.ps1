# Start all 5 database containers in WSL2 and keep WSL2 awake while this terminal stays open.
# Press Ctrl+C to stop keeping WSL2 awake (containers can be stopped with: docker compose -f docker-compose.infra.yml stop).

Write-Host "Starting 5 database containers in WSL2 (Ubuntu-22.04)..." -ForegroundColor Cyan
wsl -d Ubuntu-22.04 -u root -- sh -c "cd /mnt/c/code/ontology_base && docker compose -f docker-compose.infra.yml up -d --wait && docker compose -f docker-compose.infra.yml ps && echo '' && echo 'All 5 databases are healthy and ready on 127.0.0.1! Keep this window open while developing (Ctrl+C to exit).' && exec sleep infinity"
