# AI 테스트 서버 (내 컴퓨터 전용)
# 화면이 보낸 요청을 queue 폴더에 파일로 떨어뜨리고, 하위 에이전트가 쓴 답 파일이 생기면 그대로 돌려준다.
#   POST /recommend : 추천 결과 화면(result.html)의 AI 추천
#   POST /chat      : 오름 도우미 대화창(chat.html). 서버가 docs/oreums.json과 챗봇 지시문을 붙여서 에이전트에 넘긴다
# 이 서버에는 API 키가 없다. 답은 하위 에이전트가 쓴다. 사용법은 docs/AI연결구조.md 참고.
#   powershell -ExecutionPolicy Bypass -File ai-test/server.ps1   →  http://localhost:8770
param([int]$Port = 8770, [int]$WaitSeconds = 100)

$queue = Join-Path $PSScriptRoot 'queue'
$docs = Join-Path (Split-Path $PSScriptRoot -Parent) 'docs'
New-Item -ItemType Directory -Force $queue | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
# 이 화면 주소에서 온 요청만 받는다 (다른 웹사이트가 내 컴퓨터로 요청을 보내는 것을 막는다)
$allowed = @('http://localhost:8766', 'http://127.0.0.1:8766', 'http://localhost:8767', 'http://127.0.0.1:8767')

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "AI test server at http://localhost:$Port/  (queue: $queue, wait up to ${WaitSeconds}s)"

function Send($res, [int]$code, [string]$text) {
  $bytes = $utf8.GetBytes($text)
  $res.StatusCode = $code
  $res.ContentType = 'application/json; charset=utf-8'
  $res.Headers.Add('Cache-Control', 'no-store')
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
  $res.Close()
}

# 요청 내용을 파일로 떨어뜨리고 하위 에이전트의 답 파일을 기다렸다가 돌려준다
function Relay($res, [string]$body) {
  $id = [guid]::NewGuid().ToString('N').Substring(0, 8)
  $reqFile = Join-Path $queue "$id.request.json"
  $resFile = Join-Path $queue "$id.response.json"
  [System.IO.File]::WriteAllText($reqFile, $body, $utf8)
  Write-Host "[$id] 요청 받음, 하위 에이전트의 답을 기다리는 중…"
  $end = (Get-Date).AddSeconds($WaitSeconds)
  while (-not (Test-Path $resFile) -and (Get-Date) -lt $end) { Start-Sleep -Milliseconds 300 }
  if (Test-Path $resFile) {
    Start-Sleep -Milliseconds 200   # 파일 쓰기가 끝나길 잠깐 기다린다
    $answer = [System.IO.File]::ReadAllText($resFile, $utf8).TrimStart([char]0xFEFF)
    Remove-Item $reqFile, $resFile -Force -ErrorAction SilentlyContinue
    Write-Host "[$id] 답 돌려줌"
    Send $res 200 $answer
  } else {
    Remove-Item $reqFile -Force -ErrorAction SilentlyContinue
    Write-Host "[$id] 시간 초과"
    Send $res 504 '{"error":"하위 에이전트가 시간 안에 답하지 않았어요"}'
  }
}

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request; $res = $ctx.Response
  try {
    $origin = $req.Headers['Origin']
    if ($origin) {
      if ($allowed -notcontains $origin) { Send $res 403 '{"error":"허용되지 않은 주소에서 온 요청이에요"}'; continue }
      $res.Headers.Add('Access-Control-Allow-Origin', $origin)
      $res.Headers.Add('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
      $res.Headers.Add('Access-Control-Allow-Headers', 'Content-Type')
      $res.Headers.Add('Vary', 'Origin')
    }
    $path = $req.Url.AbsolutePath
    if ($req.HttpMethod -eq 'OPTIONS') { $res.StatusCode = 204; $res.Close(); continue }
    if ($req.HttpMethod -eq 'GET' -and $path -eq '/health') {
      $n = @(Get-ChildItem $queue -Filter *.request.json -ErrorAction SilentlyContinue).Count
      Send $res 200 "{`"ok`":true,`"pending`":$n}"; continue
    }
    if ($req.HttpMethod -eq 'POST' -and ($path -eq '/recommend' -or $path -eq '/chat')) {
      $reader = New-Object System.IO.StreamReader($req.InputStream, [System.Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd(); $reader.Close()
      if ($path -eq '/chat') {
        # 화면에서는 질문과 앞선 대화만 받는다. 오름 정보와 지시문은 이 서버에 저장된 파일에서 붙인다.
        $in = $body | ConvertFrom-Json
        $q = [string]$in.question
        if (-not $q.Trim()) { Send $res 400 '{"error":"질문이 비어 있어요"}'; continue }
        if ($q.Length -gt 300) { $q = $q.Substring(0, 300) }
        $hist = @()
        foreach ($h in @($in.history) | Select-Object -Last 12) {
          if ($h -and $h.text) {
            $t = [string]$h.text; if ($t.Length -gt 300) { $t = $t.Substring(0, 300) }
            $hist += [ordered]@{ role = $(if ($h.role -eq 'user') { 'user' } else { 'bot' }); text = $t }
          }
        }
        $system = [System.IO.File]::ReadAllText((Join-Path $docs 'prompts\chat-system-prompt.md'), $utf8)
        $oreums = ([System.IO.File]::ReadAllText((Join-Path $docs 'oreums.json'), $utf8)).TrimStart([char]0xFEFF)
        $qJson = ConvertTo-Json -InputObject $q -Compress
        $sJson = ConvertTo-Json -InputObject $system -Compress
        $hJson = if ($hist.Count -eq 0) { '[]' } else { ConvertTo-Json -InputObject @($hist) -Compress -Depth 5 }
        $body = "{`"kind`":`"chat`",`"system`":$sJson,`"input`":{`"question`":$qJson,`"history`":$hJson,`"oreums`":$oreums}}"
      }
      Relay $res $body
      continue
    }
    Send $res 404 '{"error":"없는 주소예요"}'
  } catch {
    Write-Host "오류: $($_.Exception.Message)"
    try { Send $res 500 '{"error":"서버 오류"}' } catch {}
  }
}
