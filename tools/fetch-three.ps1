# Descarga Three.js (version fija) y todas las dependencias relativas de los addons usados.
param([string]$Version = "0.170.0", [string]$Out = "$PSScriptRoot\..\game\vendor\three")
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$base = "https://cdn.jsdelivr.net/npm/three@$Version/"
$queue = New-Object System.Collections.Queue
@(
  'build/three.module.js',
  'examples/jsm/objects/Sky.js',
  'examples/jsm/postprocessing/EffectComposer.js',
  'examples/jsm/postprocessing/RenderPass.js',
  'examples/jsm/postprocessing/UnrealBloomPass.js',
  'examples/jsm/postprocessing/OutputPass.js',
  'examples/jsm/postprocessing/SMAAPass.js',
  'examples/jsm/postprocessing/GTAOPass.js',
  'examples/jsm/postprocessing/ShaderPass.js',
  'examples/jsm/utils/BufferGeometryUtils.js'
) | ForEach-Object { $queue.Enqueue($_) }
$seen = @{}
while ($queue.Count -gt 0) {
  $rel = $queue.Dequeue()
  if ($seen.ContainsKey($rel)) { continue }
  $seen[$rel] = $true
  $dest = Join-Path $Out $rel
  New-Item -ItemType Directory -Force (Split-Path $dest) | Out-Null
  Invoke-WebRequest -Uri ($base + $rel) -OutFile $dest -UseBasicParsing
  $text = [IO.File]::ReadAllText($dest)
  foreach ($m in [regex]::Matches($text, "(?:from|import)\s*['""](\.{1,2}/[^'""]+)['""]")) {
    $dir = [IO.Path]::GetDirectoryName($rel).Replace('\', '/')
    $parts = New-Object System.Collections.Generic.List[string]
    foreach ($p in ($dir + '/' + $m.Groups[1].Value).Split('/')) {
      if ($p -eq '' -or $p -eq '.') { continue }
      if ($p -eq '..') { $parts.RemoveAt($parts.Count - 1) } else { $parts.Add($p) }
    }
    $queue.Enqueue(($parts -join '/'))
  }
}
"Descargados: $($seen.Count) archivos en $Out"
