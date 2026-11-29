<#
.SYNOPSIS
  Merge the original author's updates (remote "upstream") into main, which holds our own changes on top.
#>
$ErrorActionPreference = "Stop"
if (git status --porcelain --untracked-files=no) { throw "Commit or stash tracked changes first." }
git fetch upstream
git switch main
git merge --no-edit upstream/main
if ($LASTEXITCODE -ne 0) { throw "Merge conflict: resolve, commit, then 'git push origin main'." }
git push origin main
