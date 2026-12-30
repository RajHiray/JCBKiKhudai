# Uses the packaged Windows app the way a screen reader does: it finds buttons by their name and presses them.
param(
  [Parameter(Mandatory)] [string] $App,
  # Names of the buttons to press, separated by "|".
  [string] $Press = '',
  # Text that must be on the screen afterwards.
  [Parameter(Mandatory)] [string] $Expect,
  [Parameter(Mandatory)] [string] $Picture
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing, System.Windows.Forms
$scope = [System.Windows.Automation.TreeScope]
$buttonType = [System.Windows.Automation.ControlType]::Button
$longestWait = 60

function Get-Element {
  $idProperty = [System.Windows.Automation.AutomationElement]::ProcessIdProperty
  $isApp = New-Object System.Windows.Automation.PropertyCondition($idProperty, $process.Id)
  $desktop = [System.Windows.Automation.AutomationElement]::RootElement
  foreach ($window in $desktop.FindAll($scope::Children, $isApp)) {
    $window.FindAll($scope::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  }
}

function Wait-Element([string] $Name, [switch] $AsButton) {
  $end = (Get-Date).AddSeconds($longestWait)
  do {
    if ($process.HasExited) { throw "The app closed by itself with code $($process.ExitCode)." }
    $shown = @()
    foreach ($element in @(Get-Element)) {
      try { $current = $element.Current; $label = $current.Name; $type = $current.ControlType }
      catch { continue } # It disappeared while the screen changed.
      if ($label) { $shown += $label }
      if ($label -like "$Name*" -and (-not $AsButton -or $type -eq $buttonType)) { return $element }
    }
    Start-Sleep -Milliseconds 500
  } while ((Get-Date) -lt $end)
  throw "The app did not show '$Name'. It showed: $(($shown | Select-Object -Unique) -join ' | ')"
}

function Save-Picture {
  New-Item -ItemType Directory -Force (Split-Path $Picture) | Out-Null
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bitmap = New-Object System.Drawing.Bitmap($screen.Width, $screen.Height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
  $bitmap.Save($Picture)
}

$isForced = $false
$process = Start-Process -FilePath $App -PassThru
$process.Handle | Out-Null # Without this, Windows forgets the exit code.
try {
  foreach ($name in @($Press -split '\|' | Where-Object { $_ })) {
    $button = Wait-Element $name -AsButton
    $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
    Write-Host "Pressed '$name'"
  }
  Wait-Element $Expect | Out-Null
  Write-Host "Saw '$Expect'"
  Start-Sleep -Seconds 2 # Lets the 3D view draw before the picture is taken.
}
finally {
  try { Save-Picture }
  catch { Write-Host "No picture: $_" }
  $process.Refresh()
  if (-not $process.HasExited) {
    # Asks the window to close, the way its close button does.
    $process.CloseMainWindow() | Out-Null
    $isForced = -not $process.WaitForExit(30000)
    if ($isForced) { $process.Kill() }
  }
}
if ($isForced) { throw 'The app did not close when asked to.' }
