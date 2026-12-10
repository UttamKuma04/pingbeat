# Capture the screenshot matrix for the UI rebuild.
#
#   cd frontend; npm run build; npx vite preview --port 4317 --strictPort
#   .\docs\ui-rebuild\screenshot.ps1 -Out docs\ui-rebuild\after
#
# Headless Chrome rather than Playwright: no 300 MB browser download, and the
# shipped production build is what gets photographed.

param(
  [string]$Out  = "docs\ui-rebuild\after",
  [string]$Base = "http://localhost:4317"
)

$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
if (-not (Test-Path $chrome)) { throw "Chrome not found at $chrome" }

$outFull = (New-Item -ItemType Directory -Force $Out).FullName

# name, path, width, height. Tall viewports so the shot covers the whole page.
$shots = @(
  @("home",        "/",               1440, 5200),
  @("home-390",    "/",                390, 6400),
  @("self-hosting","/self-hosting",   1440, 3000),
  @("about",       "/about",          1440, 2600),
  @("login",       "/login",          1440, 1200),
  @("compare",     "/compare",        1440, 2600),
  @("notfound",    "/does-not-exist", 1440, 1000)
)

$i = 0
foreach ($s in $shots) {
  $i++
  # A fresh profile per launch; reusing one makes Chrome silently skip the
  # screenshot when invocations come back to back.
  $profile = Join-Path $env:TEMP "chr-shot-$i"
  & $chrome --headless=new --disable-gpu --hide-scrollbars `
            --virtual-time-budget=6000 "--user-data-dir=$profile" `
            "--window-size=$($s[2]),$($s[3])" `
            "--screenshot=$outFull\$($s[0]).png" "$Base$($s[1])"
  Write-Output "captured $($s[0])"
}

Get-ChildItem $outFull | Select-Object Name, Length
