param(
    [string]$Url = "http://localhost:18080/api/info",
    [int]$Count = 50
)

# envia peticiones frescas sin conexion persistente
$counts = @{}
$codes = @{}
$pods = @{}

for ($i = 1; $i -le $Count; $i++) {
    $req = [System.Net.HttpWebRequest]::Create("$Url`?r=$i-$([Guid]::NewGuid().ToString('N').Substring(0,6))")
    $req.Method = "GET"
    $req.KeepAlive = $false
    $req.Timeout = 5000
    $statusCode = 0
    $body = ""

    # lee respuesta incluso ante error http
    try {
        $resp = $req.GetResponse()
        $statusCode = [int]$resp.StatusCode
        $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $body = $reader.ReadToEnd()
        $reader.Close()
        $resp.Close()
    } catch [System.Net.WebException] {
        if ($_.Exception.Response) {
            $errResp = $_.Exception.Response
            $statusCode = [int]$errResp.StatusCode
            $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream())
            $body = $reader.ReadToEnd()
            $reader.Close()
            $errResp.Close()
        } else {
            $statusCode = 0
        }
    }

    $codes["HTTP $statusCode"] = ($codes["HTTP $statusCode"] -as [int]) + 1
    if ($body) {
        try {
            $json = $body | ConvertFrom-Json
            $ver = $json.version
            $pod = $json.pod
            $counts[$ver] = ($counts[$ver] -as [int]) + 1
            $pods[$pod] = ($pods[$pod] -as [int]) + 1
        } catch {
            $counts["desconocido"] = ($counts["desconocido"] -as [int]) + 1
        }
    } else {
        $counts["sin-respuesta"] = ($counts["sin-respuesta"] -as [int]) + 1
    }
}

# muestra tabla resumen por cada version
Write-Output ""
Write-Output "Resumen de $Count peticiones hacia $Url"
Write-Output "--------------------------------------------------"
foreach ($k in ($counts.Keys | Sort-Object)) {
    $n = $counts[$k]
    $pct = [math]::Round(($n * 100.0) / $Count, 1)
    Write-Output ("  Version {0,-12}: {1,3} / {2}  -  {3}%" -f $k, $n, $Count, $pct)
}
Write-Output "Codigos HTTP:"
foreach ($c in ($codes.Keys | Sort-Object)) {
    $n = $codes[$c]
    $pct = [math]::Round(($n * 100.0) / $Count, 1)
    Write-Output ("  {0,-12}: {1,3} / {2}  -  {3}%" -f $c, $n, $Count, $pct)
}
Write-Output "Pods distintos alcanzados: $($pods.Count)"
