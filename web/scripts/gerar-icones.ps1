# Gera os icones do aplicativo com o mesmo desenho de src/shared/ui/Marca.tsx. Rode de dentro de web/:
#   powershell -File scripts/gerar-icones.ps1
Add-Type -AssemblyName System.Drawing
$publico = Join-Path $PSScriptRoot '..\public'
$logo = [System.Drawing.Image]::FromFile((Resolve-Path (Join-Path $publico 'logo.png')))
$fundo = [System.Drawing.ColorTranslator]::FromHtml('#0f2147')
$cartao = [System.Drawing.ColorTranslator]::FromHtml('#5585e0')
$claro = [System.Drawing.ColorTranslator]::FromHtml('#eef2f8')

function Add-Retangulo($g, $cor, $x, $y, $l, $a, $r) {
    $caminho = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 2 * $r
    $caminho.AddArc($x, $y, $d, $d, 180, 90)
    $caminho.AddArc($x + $l - $d, $y, $d, $d, 270, 90)
    $caminho.AddArc($x + $l - $d, $y + $a - $d, $d, $d, 0, 90)
    $caminho.AddArc($x, $y + $a - $d, $d, $d, 90, 90)
    $caminho.CloseFigure()
    $g.FillPath((New-Object System.Drawing.SolidBrush $cor), $caminho)
}

# Ocupa: a parte do icone que o desenho de 120 por 120 usa. O mascaravel precisa caber no circulo do Android.
function Save-Icone($nome, $lado, $ocupa, $comCartao = $true) {
    $grande = New-Object System.Drawing.Bitmap 1024, 1024
    $g = [System.Drawing.Graphics]::FromImage($grande)
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.PixelOffsetMode = 'HighQuality'
    $g.Clear($fundo)
    $margem = 1024 * (1 - $ocupa) / 2
    $escala = 1024 * $ocupa / 120
    $g.TranslateTransform($margem, $margem)
    $g.ScaleTransform($escala, $escala)
    $lugar = 0, 0, 120
    if ($comCartao) {
        $estado = $g.Save()
        $g.TranslateTransform(60, 40)
        $g.RotateTransform(-8)
        $g.TranslateTransform(-60, -40)
        Add-Retangulo $g $cartao 15 8 90 58 10
        Add-Retangulo $g ([System.Drawing.Color]::FromArgb(204, $claro)) 25 17 26 6 3
        Add-Retangulo $g ([System.Drawing.Color]::FromArgb(153, $claro)) 82 16 14 10 3
        $g.Restore($estado)
        $g.FillEllipse((New-Object System.Drawing.SolidBrush $fundo), 13, 29, 94, 94)
        $lugar = 16.8, 33, 86.4
    }

    # A logo e uma mascara: pinta na cor clara, usando so a transparencia dela.
    $matriz = New-Object System.Drawing.Imaging.ColorMatrix
    $matriz.Matrix00 = 0
    $matriz.Matrix11 = 0
    $matriz.Matrix22 = 0
    $matriz.Matrix40 = $claro.R / 255
    $matriz.Matrix41 = $claro.G / 255
    $matriz.Matrix42 = $claro.B / 255
    $atributos = New-Object System.Drawing.Imaging.ImageAttributes
    $atributos.SetColorMatrix($matriz)
    $x, $y, $l = $lugar
    $pontos = [System.Drawing.PointF[]]@(
        [System.Drawing.PointF]::new($x, $y),
        [System.Drawing.PointF]::new($x + $l, $y),
        [System.Drawing.PointF]::new($x, $y + $l))
    $origem = [System.Drawing.RectangleF]::new(0, 0, $logo.Width, $logo.Height)
    $g.DrawImage($logo, $pontos, $origem, [System.Drawing.GraphicsUnit]::Pixel, $atributos)
    $g.Dispose()

    $final = New-Object System.Drawing.Bitmap $lado, $lado
    $f = [System.Drawing.Graphics]::FromImage($final)
    $f.InterpolationMode = 'HighQualityBicubic'
    $f.PixelOffsetMode = 'HighQuality'
    $semBorda = New-Object System.Drawing.Imaging.ImageAttributes
    $semBorda.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $f.DrawImage($grande, [System.Drawing.Rectangle]::new(0, 0, $lado, $lado), 0, 0, 1024, 1024, [System.Drawing.GraphicsUnit]::Pixel, $semBorda)
    $f.Dispose()
    $final.Save((Join-Path $publico $nome), [System.Drawing.Imaging.ImageFormat]::Png)
}

Save-Icone 'icone-180.png' 180 0.8
Save-Icone 'icone-192.png' 192 0.8
Save-Icone 'icone-512.png' 512 0.8
Save-Icone 'icone-512-mascaravel.png' 512 0.62
# Na aba do navegador o cartao viraria um borrao: so a logo.
Save-Icone 'favicon.png' 64 0.84 $false
$logo.Dispose()
