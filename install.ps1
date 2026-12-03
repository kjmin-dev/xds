# Installs the xds command-line tool on Windows.
#
#   powershell -ExecutionPolicy Bypass -c "irm https://raw.githubusercontent.com/kjmin-dev/xds/main/install.ps1 | iex"
#
# Environment:
#   XDS_VERSION         the release to install, such as 1.0.0 (default: the latest)
#   XDS_INSTALL_DIR     where xds.exe goes (default: %LOCALAPPDATA%\Programs\xds\bin)
#   XDS_NO_MODIFY_PATH  set to 1 to leave the user's PATH as it is
#   XDS_DOWNLOAD_BASE   where the archives are, instead of the GitHub release: a URL, or a
#                       local directory, which is how this script is tested
#
# It runs on Windows PowerShell 5.1 and on PowerShell 7. It is read whole by `iex` before it runs,
# and everything is inside a function called on the last line, so a download that was cut short
# runs nothing. It throws rather than exits: `exit` would close the window `iex` runs in.

function Install-Xds {
  $ErrorActionPreference = 'Stop'
  # Windows PowerShell draws a progress bar for every block of a download, which makes it slow.
  $ProgressPreference = 'SilentlyContinue'
  # Windows PowerShell 5.1 offers TLS 1.0 first, which GitHub refuses.
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $repository = 'kjmin-dev/xds'
  # The one Windows build, which Windows on Arm runs under emulation.
  $target = 'x86_64-pc-windows-msvc'
  switch ($env:PROCESSOR_ARCHITECTURE) {
    'AMD64' { }
    'ARM64' { Write-Host 'Installing the x86_64 build, which Windows on Arm runs under emulation.' }
    default { throw "xds install: there is no xds build for the $($env:PROCESSOR_ARCHITECTURE) architecture. Builds exist for x86_64." }
  }

  $archive = "xds-$target.tar.gz"
  $version = if ($env:XDS_VERSION) { $env:XDS_VERSION } else { 'latest' }
  $installDir = if ($env:XDS_INSTALL_DIR) { $env:XDS_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'Programs\xds\bin' }

  if ($env:XDS_DOWNLOAD_BASE) {
    $base = $env:XDS_DOWNLOAD_BASE.TrimEnd('/', '\')
  } elseif ($version -eq 'latest') {
    $base = "https://github.com/$repository/releases/latest/download"
  } else {
    $base = "https://github.com/$repository/releases/download/v$($version.TrimStart('v'))"
  }
  $local = Test-Path -LiteralPath $base -PathType Container

  $work = Join-Path ([IO.Path]::GetTempPath()) ("xds-install-" + [Guid]::NewGuid())
  New-Item -ItemType Directory -Path $work | Out-Null
  try {
    Write-Host "Downloading $archive ($version)"
    foreach ($name in @($archive, "$archive.sha256")) {
      $destination = Join-Path $work $name
      try {
        if ($local) {
          Copy-Item -LiteralPath (Join-Path $base $name) -Destination $destination
        } else {
          Invoke-WebRequest -Uri "$base/$name" -OutFile $destination -UseBasicParsing
        }
      } catch {
        throw "xds install: could not download $base/$name"
      }
    }

    # The file holds "<checksum>  <name>", as sha256sum writes it.
    $expected = ((Get-Content -LiteralPath (Join-Path $work "$archive.sha256") -Raw).Trim() -split '\s+')[0]
    $actual = (Get-FileHash -LiteralPath (Join-Path $work $archive) -Algorithm SHA256).Hash
    # PowerShell compares strings without regard to case, and the two write hex in different cases.
    if (-not $expected -or $expected -ne $actual) {
      throw "xds install: the checksum of $archive does not match. Expected $expected, got $actual. Nothing was installed."
    }

    # tar.exe has come with Windows since Windows 10 1803.
    & tar.exe -xzf (Join-Path $work $archive) -C $work
    if ($LASTEXITCODE -ne 0) { throw "xds install: could not unpack $archive." }
    $binary = Join-Path $work 'xds.exe'
    if (-not (Test-Path -LiteralPath $binary)) { throw "xds install: $archive does not contain xds.exe." }

    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    $installed = Join-Path $installDir 'xds.exe'
    # A running xds.exe cannot be overwritten, but it can be renamed out of the way.
    if (Test-Path -LiteralPath $installed) {
      $old = Join-Path $installDir 'xds.exe.old'
      Remove-Item -LiteralPath $old -Force -ErrorAction SilentlyContinue
      Move-Item -LiteralPath $installed -Destination $old -Force
    }
    Copy-Item -LiteralPath $binary -Destination $installed
    Remove-Item -LiteralPath (Join-Path $installDir 'xds.exe.old') -Force -ErrorAction SilentlyContinue

    Write-Host "Installed $(& $installed --version) to $installed"
  } finally {
    Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue
  }

  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  $entries = @($userPath -split ';' | Where-Object { $_ })
  if ($entries -contains $installDir) {
    Write-Host "Run 'xds --help' to get started."
  } elseif ($env:XDS_NO_MODIFY_PATH -eq '1') {
    Write-Host ''
    Write-Host "$installDir is not on your PATH. Add it in Settings, under Environment Variables, or with:"
    Write-Host ''
    Write-Host "  [Environment]::SetEnvironmentVariable('Path', `"$installDir;`" + [Environment]::GetEnvironmentVariable('Path', 'User'), 'User')"
  } else {
    # The user's own PATH, which needs no administrator, and which a new terminal reads.
    [Environment]::SetEnvironmentVariable('Path', (@($installDir) + $entries) -join ';', 'User')
    $env:Path = "$installDir;$env:Path"
    Write-Host "Added $installDir to your PATH. Open a new terminal and run 'xds --help'."
  }
}

Install-Xds
