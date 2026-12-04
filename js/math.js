// ========================================================
// VALIDACIÓN Y CÁLCULO VECTORIAL
// ========================================================
function readNum(id) {
  const s = document.getElementById(id).value.trim();
  return s === '' ? NaN : Number(s);
}

function validateInputs() {
  if (activeSystem === 'cartesian') {
    if (!isFinite(readNum('inpVx')) || !isFinite(readNum('inpVy'))) return 'Ingresa valores numéricos para Ax y Ay.';
  } else if (activeSystem === 'polar') {
    const r = readNum('inpR');
    if (!isFinite(r)) return 'Ingresa la magnitud r.';
    if (r < 0) return 'La magnitud r no puede ser negativa. Para cambiar de sentido usa el ángulo θ (por ejemplo, suma 180°).';
    if (!isFinite(readNum('inpTheta'))) return 'Ingresa el ángulo polar θ.';
  } else if (activeSystem === 'geographic') {
    const r = readNum('inpGeoR');
    if (!isFinite(r)) return 'Ingresa la magnitud r.';
    if (r < 0) return 'La magnitud r no puede ser negativa.';
    const a = readNum('inpGeoAngle');
    if (!isFinite(a)) return 'Ingresa la desviación del rumbo.';
    if (a < 0 || a > 90) return 'La desviación del rumbo debe estar entre 0° y 90°.';
  }
  return null;
}

function computeVectorFromActiveInputs() {
  let x = 0, y = 0;

  if (activeSystem === 'cartesian') {
    x = parseFloat(document.getElementById('inpVx').value) || 0;
    y = parseFloat(document.getElementById('inpVy').value) || 0;
  } else if (activeSystem === 'polar') {
    const r = parseFloat(document.getElementById('inpR').value);
    let theta = parseFloat(document.getElementById('inpTheta').value);
    theta = ((theta % 360) + 360) % 360;
    const rad = theta * (Math.PI / 180);
    x = r * Math.cos(rad);
    y = r * Math.sin(rad);
  } else if (activeSystem === 'geographic') {
    const r = parseFloat(document.getElementById('inpGeoR').value);
    const pAxis = document.getElementById('selGeoPrimary').value;
    const sAxis = document.getElementById('selGeoSecondary').value;
    const angle = parseFloat(document.getElementById('inpGeoAngle').value);

    const rad = angle * (Math.PI / 180);
    const isWest = (sAxis === 'W' || sAxis === 'O');

    const signX = isWest ? -1 : 1;
    const signY = pAxis === 'N' ? 1 : -1;

    x = signX * r * Math.sin(rad);
    y = signY * r * Math.cos(rad);
  }

  // Limpieza estricta de punto flotante
  if (Math.abs(x) < 1e-7) x = 0;
  if (Math.abs(y) < 1e-7) y = 0;

  const r = Math.hypot(x, y);

  let thetaRad = Math.atan2(y, x);
  if (thetaRad < 0) thetaRad += 2 * Math.PI;
  let thetaDeg = (thetaRad * 180) / Math.PI;
  if (thetaDeg >= 359.995) thetaDeg = 0;

  // Cuadrantes y casos axiales exactos
  let quadrant = 'I';
  if (x === 0 && y === 0) quadrant = 'Origen';
  else if (x === 0 && y > 0) quadrant = 'Eje +Y (Norte)';
  else if (x === 0 && y < 0) quadrant = 'Eje -Y (Sur)';
  else if (y === 0 && x > 0) quadrant = 'Eje +X (Este)';
  else if (y === 0 && x < 0) quadrant = 'Eje -X (Oeste)';
  else if (x > 0 && y > 0) quadrant = 'I';
  else if (x < 0 && y > 0) quadrant = 'II';
  else if (x < 0 && y < 0) quadrant = 'III';
  else quadrant = 'IV';

  const absX = Math.abs(x);
  const absY = Math.abs(y);
  let phiDeg = 0;
  if (absX > 1e-7 && absY > 1e-7) {
    phiDeg = (Math.atan(absY / absX) * 180) / Math.PI;
  } else if (absX <= 1e-7 && absY > 1e-7) {
    phiDeg = 90;
  } else {
    phiDeg = 0;
  }

  let alphaDeg = 0;
  let betaDeg = 0;
  if (r > 1e-7) {
    alphaDeg = (Math.acos(Math.max(-1, Math.min(1, x / r))) * 180) / Math.PI;
    betaDeg = (Math.acos(Math.max(-1, Math.min(1, y / r))) * 180) / Math.PI;
  }

  const ux = r > 1e-7 ? (Math.abs(x) < 1e-7 ? 0 : x / r) : 0;
  const uy = r > 1e-7 ? (Math.abs(y) < 1e-7 ? 0 : y / r) : 0;

  let geoPrimary = y >= 0 ? 'N' : 'S';
  let geoSecondary = x >= 0 ? 'E' : 'W';
  let geoAngle = 0;

  if (activeSystem === 'geographic') {
    geoPrimary = document.getElementById('selGeoPrimary').value;
    geoSecondary = document.getElementById('selGeoSecondary').value;
    geoAngle = Math.min(90, Math.max(0, parseFloat(document.getElementById('inpGeoAngle').value) || 0));
  } else if (r > 1e-7) {
    geoAngle = (Math.asin(Math.max(0, Math.min(1, absX / r))) * 180) / Math.PI;
  }

  let geoStr = `${geoPrimary} ${geoAngle.toFixed(2)}° ${geoSecondary}`;
  let geoMeaning = '';
  const isWestWord = (geoSecondary === 'W' || geoSecondary === 'O');

  if (r < 1e-7) {
    geoStr = 'Vector nulo';
    geoMeaning = 'El vector es nulo (magnitud 0): no tiene dirección.';
  } else if (absX < 1e-7) {
    geoStr = (y >= 0) ? 'Norte (N)' : 'Sur (S)';
    geoMeaning = `Significa ${r.toFixed(2)} ${currentUnit} con dirección exacta hacia el ${y >= 0 ? 'Norte' : 'Sur'}.`;
  } else if (absY < 1e-7) {
    geoStr = (x >= 0) ? 'Este (E)' : (isWestWord ? 'Oeste (W)' : 'Oeste (O)');
    geoMeaning = `Significa ${r.toFixed(2)} ${currentUnit} con dirección exacta hacia el ${x >= 0 ? 'Este' : 'Oeste'}.`;
  } else {
    const cardinalDirection = (geoPrimary === 'N' ? 'Nor' : 'Sur') + (isWestWord ? 'oeste' : 'este');
    const fromAxis = geoPrimary === 'N' ? 'Norte' : 'Sur';
    const toAxis = isWestWord ? 'Oeste' : 'Este';
    geoMeaning = `Significa ${r.toFixed(2)} ${currentUnit} con dirección hacia el ${cardinalDirection}, desviándose ${geoAngle.toFixed(2)}° desde el ${fromAxis} hacia el ${toAxis}.`;
  }

  const signY = y >= 0 ? '+' : '-';
  const cartesianFormatted = `A⃗ = ${x.toFixed(2)}î ${signY} ${Math.abs(y).toFixed(2)}ĵ [${currentUnit}]`;

  return {
    x, y, r,
    thetaDeg,
    phiDeg,
    quadrant,
    alphaDeg,
    betaDeg,
    geoPrimary,
    geoAngle,
    geoSecondary,
    geoStr,
    geoMeaning,
    cartesianFormatted,
    ux, uy
  };
}
