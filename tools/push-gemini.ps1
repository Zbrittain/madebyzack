# MadeByZack: put Gemini's answers live from your own Windows PC (no Claude needed).
#
# Start it by double-clicking "Push Gemini changes.bat" (tools/push-gemini.bat).
# First run: installs Git and Python if missing, downloads the site code, makes your folders.
# Every run:
#   1. gets the latest site code from GitHub
#   2. checks every .txt in "1 Put Gemini answers here" fits the code
#   3. applies them and builds the whole site as a test
#   4. opens a preview in your browser and asks "Push live?"
#   5. only if you say Y: saves and pushes to GitHub (the site goes live in a few minutes)
#   6. moves the answers to "2 Done" and refreshes "3 Code for Gemini"
# If anything fails, nothing is pushed and you get a message to paste back to Gemini.
# Keep this file plain ASCII (Windows PowerShell 5 reads it that way).

function Say($text, $colour = "White") { Write-Host $text -ForegroundColor $colour }

function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
}

function Find-Python {
    foreach ($cmd in @("py", "python", "python3")) {
        if (Get-Command $cmd -ErrorAction SilentlyContinue) {
            $v = & $cmd --version 2>$null
            if ($LASTEXITCODE -eq 0 -and "$v" -match "Python 3") { return $cmd }
        }
    }
    return $null
}

function Ensure-Tools {
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        Say "Installing Git (one time only, say Yes if Windows asks)..." Yellow
        winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
        Refresh-Path
    }
    if (-not (Find-Python)) {
        Say "Installing Python (one time only, say Yes if Windows asks)..." Yellow
        winget install --id Python.Python.3.12 -e --silent --accept-package-agreements --accept-source-agreements
        Refresh-Path
    }
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Say "Git is not installed. Install it from git-scm.com, then run this again." Red; return $false }
    if (-not (Find-Python)) { Say "Python is not installed. Install it from python.org (tick 'Add to PATH'), then run this again." Red; return $false }
    return $true
}

function Find-WorkFolder {
    # Prefer Google Drive for Desktop, so Gemini can see the code and answers can be saved from any computer.
    $roots = @()
    foreach ($d in Get-PSDrive -PSProvider FileSystem) { $roots += (Join-Path $d.Root "My Drive") }
    $roots += (Join-Path $env:USERPROFILE "Google Drive\My Drive")
    $roots += (Join-Path $env:USERPROFILE "My Drive")
    foreach ($r in $roots) { if (Test-Path $r) { return (Join-Path $r "MadeByZack Gemini") } }
    return (Join-Path ([Environment]::GetFolderPath("MyDocuments")) "MadeByZack Gemini")
}

function Paste-Back($problem) {
    Say ""
    Say "This answer was NOT pushed." Red
    Say "Copy everything between the lines and paste it to Gemini:" Yellow
    Say "------------------------------------------------------------"
    Say "Your answer could not be applied to the latest MadeByZack code. The problem was:"
    Say $problem
    Say "Please fix this and give me the whole answer again in the same output format. For EDIT blocks, copy the FIND text exactly from the latest bundle, and make sure it appears only once in the file."
    Say "------------------------------------------------------------"
}

function Main {
    $env:PYTHONUTF8 = "1"
    $env:PYTHONIOENCODING = "utf-8"
    Say "MadeByZack: push Gemini changes" Cyan
    if (-not (Ensure-Tools)) { return }
    $py = Find-Python

    $base = Join-Path $env:USERPROFILE "MadeByZack"
    $repo = Join-Path $base "code"
    if (-not (Test-Path (Join-Path $repo ".git"))) {
        Say "Downloading the site code (one time only)..." Yellow
        New-Item -ItemType Directory -Force -Path $base | Out-Null
        git clone https://github.com/Zbrittain/madebyzack.git $repo
        if ($LASTEXITCODE -ne 0) { Say "Could not download the code. Check the internet and try again." Red; return }
    }
    Set-Location $repo
    git config core.autocrlf false
    if (-not (git config user.name)) { git config user.name "Zack" }
    if (-not (git config user.email)) { git config user.email "51264931+Zbrittain@users.noreply.github.com" }

    $work = Find-WorkFolder
    $inbox = Join-Path $work "1 Put Gemini answers here"
    $done = Join-Path $work "2 Done"
    $pack = Join-Path $work "3 Code for Gemini"
    foreach ($f in @($inbox, $done, $pack)) { New-Item -ItemType Directory -Force -Path $f | Out-Null }
    Say "Your Gemini folder: $work"

    Say "Getting the latest site code..."
    git fetch -q origin main
    if ($LASTEXITCODE -ne 0) { Say "Could not reach GitHub. Check the internet and try again." Red; return }
    git checkout -q -f main 2>$null
    git reset -q --hard origin/main
    git clean -q -fd

    $answers = @(Get-ChildItem -Path $inbox -File | Where-Object { $_.Name -notlike ".*" -and $_.Name -notlike "desktop.ini" })
    if ($answers.Count -eq 0) {
        Say "No answers in '1 Put Gemini answers here', so nothing to push." Yellow
    } else {
        # Check and apply each answer on its own, so one bad answer doesn't block the others.
        $ok = @()
        foreach ($a in $answers) {
            $tmp = Join-Path $env:TEMP ("mbz-gemini-" + [guid]::NewGuid().ToString("N"))
            New-Item -ItemType Directory -Force -Path $tmp | Out-Null
            Copy-Item $a.FullName $tmp
            Say ("Checking " + $a.Name + "...")
            $out = & $py tools/gemini.py apply $tmp --check 2>&1 | Out-String
            if ($LASTEXITCODE -ne 0) {
                Say ("SKIPPED " + $a.Name + " (left in the inbox)") Red
                Paste-Back $out.Trim()
                continue
            }
            & $py tools/gemini.py apply $tmp | Out-Null
            $ok += $a
        }
        $answers = $ok
        if ($answers.Count -eq 0) { Say "Nothing could be applied, so nothing was pushed." Red; return }
        Say "Building the whole site as a test (takes a minute)..."
        $build = & $py build.py 2>&1 | Out-String
        if ($LASTEXITCODE -ne 0) {
            git reset -q --hard origin/main
            git clean -q -fd
            $lines = ($build.Trim() -split "`n")
            Say ("Answers tried: " + (($answers | ForEach-Object { $_.Name }) -join ", ")) Red
            Paste-Back ("The site build failed after applying it:`n" + (($lines | Select-Object -Last 25) -join "`n"))
            return
        }
        Say "Build worked." Green

        # Preview: show the new version in the browser before anything goes live.
        $port = 8642
        $server = Start-Process -FilePath $py -ArgumentList @("-m", "http.server", "$port", "--bind", "127.0.0.1", "--directory", (Join-Path $repo "_site")) -WindowStyle Hidden -PassThru
        Start-Sleep -Seconds 2
        Say ""
        Say "PREVIEW: the new version is open in your browser (only you can see it)." Cyan
        Say "Address: http://localhost:$port/   Changed files:"
        git status --short | ForEach-Object { Say ("   " + $_) }
        Start-Process "http://localhost:$port/"
        $answer = Read-Host "Push live? Type Y and press Enter (anything else = no)"
        if ($server) { Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue }
        if ($answer.Trim().ToUpper() -ne "Y") {
            git reset -q --hard origin/main
            git clean -q -fd
            Say "Not pushed. The site is unchanged and your answers are still in the inbox." Yellow
            Say "To drop an answer, delete it from '1 Put Gemini answers here'."
            return
        }

        git add -A
        $names = ($answers | ForEach-Object { $_.BaseName }) -join ", "
        git commit -q -m "Gemini: $names"
        if ($LASTEXITCODE -ne 0) { Say "The answers made no change to the code, so nothing to push." Yellow }
        else {
            Say "Pushing to GitHub (the first time, a GitHub sign-in window opens)..."
            git push -q origin main
            if ($LASTEXITCODE -ne 0) {
                git pull -q --rebase origin main
                git push -q origin main
            }
            if ($LASTEXITCODE -ne 0) {
                git reset -q --hard origin/main
                Say "Push failed (GitHub sign-in or internet). Nothing went live. Your answers are still in the inbox, run this again." Red
                return
            }
            Say "PUSHED. The site updates in about 3 minutes." Green
            Say "Watch it here: https://github.com/Zbrittain/madebyzack/actions"
        }
        $stamp = Join-Path $done (Get-Date -Format "yyyy-MM-dd HHmm")
        New-Item -ItemType Directory -Force -Path $stamp | Out-Null
        foreach ($a in $answers) { Move-Item $a.FullName $stamp }
    }

    Say "Refreshing '3 Code for Gemini'..."
    & $py tools/gemini.py bundle $pack | Out-Null
    foreach ($f in @("gem-instructions.md", "site-reference.md", "lesson-format.md")) {
        $src = Join-Path $repo "docs\gemini\$f"
        if (Test-Path $src) { Copy-Item $src $pack -Force }
    }
    Say "All done." Green
}

Main
