// ========================================================
// ACADEMIC PROCEDURE GENERATOR
// ========================================================
function fmt(val) {
  if (Math.abs(val) < 1e-7) return '0.00';
  return val.toFixed(2);
}

function renderAcademicProcedure() {
  const { x, y, r, thetaDeg, phiDeg, quadrant, alphaDeg, betaDeg, geoStr, geoPrimary, geoAngle, geoSecondary, ux, uy } = vector;
  let text = '';

  if (activeSystem === 'cartesian') {
    const signY = y >= 0 ? '+' : '-';
    text = `DATOS INGRESADOS:
  Ax = ${fmt(x)} [${currentUnit}]
  Ay = ${fmt(y)} [${currentUnit}]

1. MAGNITUD (|A⃗|):
   |A⃗| = √(Ax² + Ay²)
   |A⃗| = √[(${fmt(x)})² + (${fmt(y)})²]
   |A⃗| = √[${fmt(x*x)} + ${fmt(y*y)}] = ${fmt(r)} [${currentUnit}]

2. VECTOR UNITARIO (û):
   û = (Ax / |A⃗|)î + (Ay / |A⃗|)ĵ
   û = (${fmt(x)} / ${fmt(r)})î + (${fmt(y)} / ${fmt(r)})ĵ
   û = ${fmt(ux)}î ${signY} ${fmt(Math.abs(uy))}ĵ

3. ÁNGULOS DIRECTORES:
   • cos(α) = Ax / |A⃗| = ${fmt(x)} / ${fmt(r)} = ${(r > 1e-7 ? x/r : 0).toFixed(4)}
     α = arccos(${(r > 1e-7 ? x/r : 0).toFixed(4)}) = ${alphaDeg.toFixed(2)}°

   • cos(β) = Ay / |A⃗| = ${fmt(y)} / ${fmt(r)} = ${(r > 1e-7 ? y/r : 0).toFixed(4)}
     β = arccos(${(r > 1e-7 ? y/r : 0).toFixed(4)}) = ${betaDeg.toFixed(2)}°

4. FORMA CANÓNICA:
   A⃗ = ${fmt(x)}î ${signY} ${fmt(Math.abs(y))}ĵ [${currentUnit}]

5. ÁNGULO POLAR (θ) DESDE +X:
${polarAngleBlock(quadrant, phiDeg, thetaDeg)}

6. RUMBO GEOGRÁFICO:
   v⃗ = (${fmt(r)} [${currentUnit}], ${geoStr})`;

  } else if (activeSystem === 'polar') {
    const signY = y >= 0 ? '+' : '-';
    text = `DATOS INGRESADOS:
  r = ${fmt(r)} [${currentUnit}]
  θ = ${thetaDeg.toFixed(2)}°

1. COMPONENTES RECTANGULARES:
   • Ax = r · cos(θ)
     Ax = ${fmt(r)} · cos(${thetaDeg.toFixed(2)}°) = ${fmt(x)} [${currentUnit}]

   • Ay = r · sen(θ)
     Ay = ${fmt(r)} · sen(${thetaDeg.toFixed(2)}°) = ${fmt(y)} [${currentUnit}]

2. VECTOR EN BASE CANÓNICA:
   A⃗ = ${fmt(x)}î ${signY} ${fmt(Math.abs(y))}ĵ [${currentUnit}]

3. VECTOR UNITARIO (û):
   û = cos(${thetaDeg.toFixed(2)}°)î + sen(${thetaDeg.toFixed(2)}°)ĵ
   û = ${fmt(ux)}î ${signY} ${fmt(Math.abs(uy))}ĵ

4. RUMBO GEOGRÁFICO:
   v⃗ = (${fmt(r)} [${currentUnit}], ${geoStr})`;

  } else if (activeSystem === 'geographic') {
    const signY = y >= 0 ? '+' : '-';
    const isWest = (geoSecondary === 'W' || geoSecondary === 'O');
    const signXStr = isWest ? '-' : '+';
    const signYStr = geoPrimary === 'N' ? '+' : '-';

    text = `DATOS INGRESADOS:
  v⃗ = (${fmt(r)} ${currentUnit}, ${geoStr})

1. COMPONENTES RECTANGULARES:
   (Ángulo medido respecto al semieje vertical ${geoPrimary === 'N' ? 'Norte' : 'Sur'}):
   • Ax = ${signXStr}${fmt(r)} · sen(${geoAngle.toFixed(2)}°) = ${fmt(x)} [${currentUnit}]
   • Ay = ${signYStr}${fmt(r)} · cos(${geoAngle.toFixed(2)}°) = ${fmt(y)} [${currentUnit}]

2. VECTOR EN BASE CANÓNICA:
   A⃗ = ${fmt(x)}î ${signY} ${fmt(Math.abs(y))}ĵ [${currentUnit}]

3. ÁNGULO POLAR (θ) DESDE +X:
${explainGeographicToPolar(geoPrimary, geoSecondary, geoAngle, thetaDeg)}

4. VECTOR UNITARIO (û):
   û = (Ax / |v⃗|)î + (Ay / |v⃗|)ĵ
   û = (${fmt(x)} / ${fmt(r)})î + (${fmt(y)} / ${fmt(r)})ĵ
   û = ${fmt(ux)}î ${signY} ${fmt(Math.abs(uy))}ĵ`;
  }

  document.getElementById('procedureText').innerText = text;
}

function explainQuadrantPolar(quad, phi, theta) {
  if (quad === 'Origen') {
    return `   El vector es nulo: el ángulo θ no está definido.`;
  } else if (typeof quad === 'string' && quad.startsWith('Eje')) {
    return `   El vector está sobre el ${quad}:
   θ = ${theta.toFixed(2)}°`;
  } else if (quad === 'I') {
    return `   En el Cuadrante I (x > 0, y > 0):
     θ = φ = ${theta.toFixed(2)}°`;
  } else if (quad === 'II') {
    return `   En el Cuadrante II (x < 0, y > 0):
     θ = 180° - φ = 180° - ${phi.toFixed(2)}° = ${theta.toFixed(2)}°`;
  } else if (quad === 'III') {
    return `   En el Cuadrante III (x < 0, y < 0):
     θ = 180° + φ = 180° + ${phi.toFixed(2)}° = ${theta.toFixed(2)}°`;
  } else {
    return `   En el Cuadrante IV (x > 0, y < 0):
     θ = 360° - φ = 360° - ${phi.toFixed(2)}° = ${theta.toFixed(2)}°`;
  }
}

function polarAngleBlock(quad, phi, theta) {
  const isQuad = ['I', 'II', 'III', 'IV'].includes(quad);
  const phiLine = isQuad ? `   φ = arctan(|Ay| / |Ax|) = ${phi.toFixed(2)}°  (ángulo de referencia)
` : '';
  return phiLine + explainQuadrantPolar(quad, phi, theta);
}

function explainGeographicToPolar(primary, secondary, rumAngle, theta) {
  const isWest = (secondary === 'W' || secondary === 'O');
  let base, sign, name;
  if (primary === 'N' && !isWest) { base = 90; sign = -1; name = 'Nor-Este (NE)'; }
  else if (primary === 'N' && isWest) { base = 90; sign = 1; name = 'Nor-Oeste (NW)'; }
  else if (primary === 'S' && isWest) { base = 270; sign = -1; name = 'Sur-Oeste (SW)'; }
  else { base = 270; sign = 1; name = 'Sur-Este (SE)'; }
  const raw = base + sign * rumAngle;
  const eq = raw >= 360 ? ` ≡ ${theta.toFixed(2)}°` : '';
  return `   En el cuadrante ${name}:
     θ = ${base}° ${sign < 0 ? '-' : '+'} Rumbo = ${base}° ${sign < 0 ? '-' : '+'} ${rumAngle.toFixed(2)}° = ${raw.toFixed(2)}°${eq}`;
}
