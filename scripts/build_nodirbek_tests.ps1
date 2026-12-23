$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.IO.Compression.FileSystem

$scriptDir = $PSScriptRoot
$repoRoot = Split-Path -Parent $scriptDir
$workspaceRoot = Split-Path -Parent $repoRoot
$sourceDir = Join-Path $workspaceRoot 'Nodirbek'
$outDir = Join-Path $repoRoot 'www\nodirbek'
$outPath = Join-Path $outDir 'tests-data.json'

if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

function Get-DocxLines {
    param([Parameter(Mandatory=$true)][string]$FilePath)
    if (-not (Test-Path $FilePath)) {
        throw "Source file not found: $FilePath"
    }
    $zip = [System.IO.Compression.ZipFile]::OpenRead($FilePath)
    try {
        $entry = $zip.GetEntry('word/document.xml')
        if ($null -eq $entry) {
            throw "word/document.xml not found inside $FilePath"
        }
        $sr = New-Object System.IO.StreamReader($entry.Open(), [System.Text.Encoding]::UTF8)
        try {
            [xml]$doc = $sr.ReadToEnd()
        } finally {
            $sr.Close()
        }
    } finally {
        $zip.Dispose()
    }

    $ns = New-Object System.Xml.XmlNamespaceManager($doc.NameTable)
    $ns.AddNamespace('w', 'http://schemas.openxmlformats.org/wordprocessingml/2006/main')
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($p in $doc.SelectNodes('//w:p', $ns)) {
        $sb = New-Object System.Text.StringBuilder
        foreach ($t in $p.SelectNodes('.//w:t', $ns)) {
            [void]$sb.Append($t.InnerText)
        }
        $txt = $sb.ToString().Trim()
        if ($txt.Length -gt 0) {
            $lines.Add($txt)
        }
    }
    return $lines
}

function Normalize-Text {
    param([string]$Text)
    return (($Text -replace '\s+', ' ').Trim())
}

function Deduplicate-Options {
    param([string[]]$Options)
    $seen = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    $unique = New-Object System.Collections.Generic.List[string]
    foreach ($opt in $Options) {
        $clean = Normalize-Text $opt
        if ($clean.Length -gt 0 -and $seen.Add($clean)) {
            $unique.Add($clean)
        }
    }
    return [string[]]$unique.ToArray()
}

$rngBytes = New-Object byte[] 4
$cryptoRng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$cryptoRng.GetBytes($rngBytes)
$cryptoRng.Dispose()
$seed = [System.BitConverter]::ToInt32($rngBytes, 0)
$script:Rng = New-Object System.Random($seed)

function Shuffle-QuestionOptions {
    param([string[]]$Options, [int]$CorrectIndex = 0)
    $tagged = New-Object System.Collections.Generic.List[object]
    for ($k = 0; $k -lt $Options.Count; $k++) {
        $tagged.Add([PSCustomObject]@{
            text      = $Options[$k]
            isCorrect = ($k -eq $CorrectIndex)
        })
    }
    for ($k = $tagged.Count - 1; $k -gt 0; $k--) {
        $j = $script:Rng.Next($k + 1)
        $tmp = $tagged[$k]
        $tagged[$k] = $tagged[$j]
        $tagged[$j] = $tmp
    }
    $outOpts = New-Object System.Collections.Generic.List[string]
    $newAns = 0
    for ($k = 0; $k -lt $tagged.Count; $k++) {
        $outOpts.Add($tagged[$k].text)
        if ($tagged[$k].isCorrect) {
            $newAns = $k
        }
    }
    return [ordered]@{
        options = [string[]]$outOpts.ToArray()
        answer  = $newAns
    }
}

# 1. Parse Anatomiya test.docx (400 questions, 5 paragraphs each)
$anatPath = Join-Path $sourceDir 'Anatomiya test.docx'
$alines = Get-DocxLines -FilePath $anatPath
if ($alines.Count -ne 2000) {
    throw "Expected 2000 non-empty paragraphs in Anatomiya test.docx, found $($alines.Count)"
}

$optPrefixRegex = '^[A-Da-d\u0410\u0430\u0412\u0432\u0421\u0441][\.\)]\s*'
$anatQuestions = New-Object System.Collections.Generic.List[object]
$anatDedupCount = 0

for ($i = 0; $i -lt 400; $i++) {
    $rawQ = $alines[$i * 5]
    $q = Normalize-Text ($rawQ -replace '^\d+[\.\)]\s*', '')
    $rawOpts = @(
        ($alines[$i * 5 + 1] -replace $optPrefixRegex, ''),
        ($alines[$i * 5 + 2] -replace $optPrefixRegex, ''),
        ($alines[$i * 5 + 3] -replace $optPrefixRegex, ''),
        ($alines[$i * 5 + 4] -replace $optPrefixRegex, '')
    )
    $uniqueOpts = Deduplicate-Options -Options $rawOpts
    if ($uniqueOpts.Count -lt 4) {
        $anatDedupCount++
    }
    if ($q.Length -lt 5 -or $uniqueOpts.Count -lt 3) {
        throw "Anatomiya question #$($i + 1) failed validation: q='$q', opts=$($uniqueOpts.Count)"
    }
    $shuffled = Shuffle-QuestionOptions -Options $uniqueOpts -CorrectIndex 0
    $anatQuestions.Add([ordered]@{
        id      = $i + 1
        q       = $q
        options = $shuffled.options
        answer  = $shuffled.answer
    })
}

# 2. Parse ingliz_tili_300_test.docx (300 questions, 1 paragraph each)
$engPath = Join-Path $sourceDir 'ingliz_tili_300_test.docx'
$elines = Get-DocxLines -FilePath $engPath
if ($elines.Count -ne 300) {
    throw "Expected 300 non-empty paragraphs in ingliz_tili_300_test.docx, found $($elines.Count)"
}

$engPattern = '^(\d+)\.\s*(.+?)\s*A\)\s*(.+?)\s+B\)\s*(.+?)\s+C\)\s*(.+?)\s+D\)\s*(.+)$'
$engQuestions = New-Object System.Collections.Generic.List[object]
$engDedupCount = 0

for ($i = 0; $i -lt 300; $i++) {
    $line = $elines[$i]
    $m = [regex]::Match($line, $engPattern)
    if (-not $m.Success) {
        throw "Ingliz tili line #$($i + 1) failed to match pattern: $line"
    }
    $q = Normalize-Text $m.Groups[2].Value
    $rawOpts = @(
        $m.Groups[3].Value,
        $m.Groups[4].Value,
        $m.Groups[5].Value,
        $m.Groups[6].Value
    )
    $uniqueOpts = Deduplicate-Options -Options $rawOpts
    if ($uniqueOpts.Count -lt 4) {
        $engDedupCount++
    }
    if ($q.Length -lt 5 -or $uniqueOpts.Count -lt 3) {
        throw "Ingliz tili question #$($i + 1) failed validation: q='$q', opts=$($uniqueOpts.Count)"
    }
    $shuffled = Shuffle-QuestionOptions -Options $uniqueOpts -CorrectIndex 0
    $engQuestions.Add([ordered]@{
        id      = $i + 1
        q       = $q
        options = $shuffled.options
        answer  = $shuffled.answer
    })
}

$payload = [ordered]@{
    generatedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    subjects    = @(
        [ordered]@{
            id        = 'anatomiya'
            title     = 'Anatomiya'
            subtitle  = 'Odam anatomiyasi va fiziologiyasi (400 ta savol)'
            lang      = 'uz'
            total     = $anatQuestions.Count
            questions = $anatQuestions.ToArray()
        },
        [ordered]@{
            id        = 'ingliz-tili'
            title     = 'Ingliz tili'
            subtitle  = 'English Grammar & Vocabulary (300 ta savol)'
            lang      = 'en'
            total     = $engQuestions.Count
            questions = $engQuestions.ToArray()
        }
    )
}

$json = $payload | ConvertTo-Json -Depth 6 -Compress
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($outPath, $json, $utf8NoBom)

$fileSize = (Get-Item $outPath).Length
Write-Host "Generated: $outPath ($fileSize bytes)"
Write-Host "Anatomiya: $($anatQuestions.Count) questions ($anatDedupCount deduplicated)"
Write-Host "Ingliz tili: $($engQuestions.Count) questions ($engDedupCount deduplicated)"
