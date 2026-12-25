Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice("Microsoft Zira Desktop")
$s.Rate = 1
$items = Get-Content -Raw -Encoding UTF8 "script.json" | ConvertFrom-Json
New-Item -ItemType Directory -Force audio | Out-Null
foreach ($i in $items) {
  $s.SetOutputToWaveFile((Join-Path (Get-Location) ("audio\" + $i.id + ".wav")))
  $s.Speak($i.t)
  $s.SetOutputToNull()
}
"done"
