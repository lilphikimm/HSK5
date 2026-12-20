$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$dir = 'C:\Users\Lenovo\Downloads\hsk5\icons'
$ch = [string][char]0x4E94   # 五

# Glyph thật từ Microsoft YaHei Bold -> GraphicsPath (khử phụ thuộc font), chuẩn hoá vào ô 512
function Get-Glyph {
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $fam = New-Object System.Drawing.FontFamily 'Microsoft YaHei'
  $gp.AddString($ch, $fam, [int][System.Drawing.FontStyle]::Bold, 400, (New-Object System.Drawing.PointF 0, 0), [System.Drawing.StringFormat]::GenericTypographic)
  $b = $gp.GetBounds()
  $target = 300.0
  $k = $target / [Math]::Max($b.Width, $b.Height)
  $m = New-Object System.Drawing.Drawing2D.Matrix
  $m.Translate(-($b.X + $b.Width / 2), -($b.Y + $b.Height / 2))
  $m.Scale($k, $k, 'Append')
  $m.Translate(256, 256, 'Append')
  $gp.Transform($m)
  $gp
}

function New-Icon($size, $rounded, $path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = $size / 512.0
  $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#0f6e5c'))
  if ($rounded) {
    $r = 112 * $s * 2
    $rp = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rp.AddArc(0, 0, $r, $r, 180, 90); $rp.AddArc($size - $r, 0, $r, $r, 270, 90)
    $rp.AddArc($size - $r, $size - $r, $r, $r, 0, 90); $rp.AddArc(0, $size - $r, $r, $r, 90, 90)
    $rp.CloseFigure(); $g.FillPath($bg, $rp)
  } else { $g.FillRectangle($bg, 0, 0, $size, $size) }
  $gl = Get-Glyph
  $m = New-Object System.Drawing.Drawing2D.Matrix; $m.Scale($s, $s); $gl.Transform($m)
  $g.FillPath([System.Drawing.Brushes]::White, $gl)
  $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}
New-Icon 512 $false "$dir\icon-512.png"
New-Icon 192 $true "$dir\icon-192.png"
New-Icon 180 $false "$dir\apple-touch-icon.png"
New-Icon 32 $true "$dir\favicon-32.png"

# SVG: xuất đường viền glyph thành path
$gl = Get-Glyph
$gl.Flatten((New-Object System.Drawing.Drawing2D.Matrix), 0.2)
$sb = New-Object Text.StringBuilder
$pts = $gl.PathPoints; $types = $gl.PathTypes
for ($i = 0; $i -lt $pts.Length; $i++) {
  $t = $types[$i] -band 7
  $x = [Math]::Round($pts[$i].X, 1).ToString([Globalization.CultureInfo]::InvariantCulture)
  $y = [Math]::Round($pts[$i].Y, 1).ToString([Globalization.CultureInfo]::InvariantCulture)
  if ($t -eq 0) { [void]$sb.Append("M$x $y") } else { [void]$sb.Append("L$x $y") }
  if (($types[$i] -band 0x80) -ne 0) { [void]$sb.Append('Z') }
}
$svg = "<svg xmlns=`"http://www.w3.org/2000/svg`" viewBox=`"0 0 512 512`">`n  <rect width=`"512`" height=`"512`" rx=`"112`" fill=`"#0f6e5c`"/>`n  <path fill=`"#ffffff`" fill-rule=`"nonzero`" d=`"$($sb.ToString())`"/>`n</svg>`n"
[IO.File]::WriteAllText("$dir\icon.svg", $svg, (New-Object Text.UTF8Encoding $false))
