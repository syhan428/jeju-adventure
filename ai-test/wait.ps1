# 하위 에이전트용: 답을 기다리는 요청이 queue 폴더에 생길 때까지 기다린다.
# 요청이 있으면 파일 경로 두 줄을 출력하고 끝낸다(내용은 Read 도구로 읽는다). 없으면 NO_REQUEST를 출력한다.
param([int]$MaxSeconds = 540)

$queue = Join-Path $PSScriptRoot 'queue'
$end = (Get-Date).AddSeconds($MaxSeconds)
while ((Get-Date) -lt $end) {
  $f = Get-ChildItem $queue -Filter *.request.json -ErrorAction SilentlyContinue |
    Where-Object { -not (Test-Path ($_.FullName -replace '\.request\.json$', '.response.json')) } |
    Sort-Object LastWriteTime | Select-Object -First 1
  if ($f) {
    Write-Output "REQUEST_FILE=$($f.FullName)"
    Write-Output ("RESPONSE_FILE=" + ($f.FullName -replace '\.request\.json$', '.response.json'))
    exit 0
  }
  Start-Sleep -Seconds 1
}
Write-Output 'NO_REQUEST'
