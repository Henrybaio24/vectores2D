// ========================================================
// SINCRONIZACIÓN DE UNIDADES Y FORMULARIOS
// ========================================================
function syncUnitInputs(excludeId) {
  ['inpCartUnit', 'inpCustomUnit', 'inpGeoUnit'].forEach(id => {
    if (id === excludeId) return;
    const el = document.getElementById(id);
    if (el && el.value !== currentUnit) el.value = currentUnit;
  });
}

function restoreUnitField(el) {
  if (!el.value.trim()) el.value = currentUnit;
}

function showInputError(msg) {
  const box = document.getElementById('inputError');
  if (!box) return;
  if (msg) {
    document.getElementById('inputErrorMsg').innerText = msg;
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
}

function updateUnitBadgesInDOM() {
  const topC = document.getElementById('topCartUnit');
  const topP = document.getElementById('topPolarUnit');
  const topG = document.getElementById('topGeoUnit');
  if (topC) topC.innerText = currentUnit;
  if (topP) topP.innerText = currentUnit;
  if (topG) topG.innerText = currentUnit;

  document.querySelectorAll('.globalUnitDisplay').forEach(el => el.innerText = currentUnit);

  const badgeUnit = document.getElementById('badgeActiveUnit');
  if (badgeUnit) badgeUnit.innerText = `[${currentUnit}]`;
}

function syncUnitFrom(source) {
  let val = 'u';
  if (source === 'cartesian') {
    val = document.getElementById('inpCartUnit').value.trim() || 'u';
  } else if (source === 'polar') {
    val = document.getElementById('inpCustomUnit').value.trim() || 'u';
  } else if (source === 'geographic') {
    val = document.getElementById('inpGeoUnit').value.trim() || 'u';
  }

  currentUnit = val;
  syncUnitInputs({ cartesian: 'inpCartUnit', polar: 'inpCustomUnit', geographic: 'inpGeoUnit' }[source]);
  updateUnitBadgesInDOM();
  processCurrentInput();
}

// ========================================================
// CAMBIO DE SISTEMA Y ACTUALIZACIÓN DE INTERFAZ
// ========================================================
function selectSystem(system) {
  activeSystem = system;

  const tabs = {
    cartesian: document.getElementById('topTabCartesian'),
    polar: document.getElementById('topTabPolar'),
    geographic: document.getElementById('topTabGeographic')
  };

  Object.keys(tabs).forEach(k => {
    if (k === system) {
      tabs[k].className = 'px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-bold transition flex items-center gap-2 bg-indigo-600 text-white shadow';
    } else {
      tabs[k].className = 'px-3 md:px-4 py-1.5 rounded-lg text-xs md:text-sm font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-2';
    }
  });

  document.getElementById('fieldsCartesian').classList.toggle('hidden', system !== 'cartesian');
  document.getElementById('fieldsPolar').classList.toggle('hidden', system !== 'polar');
  document.getElementById('fieldsGeographic').classList.toggle('hidden', system !== 'geographic');

  const formTitle = document.getElementById('formTitle');
  const formSubtitle = document.getElementById('formSubtitle');
  const badgeUnit = document.getElementById('badgeActiveUnit');
  const canvasTitle = document.getElementById('canvasTitle');
  const canvasBadgeIcon = document.getElementById('canvasBadgeIcon');
  const procedureHeader = document.getElementById('procedureHeader');

  badgeUnit.innerText = `[${currentUnit}]`;

  if (system === 'cartesian') {
    formTitle.innerHTML = '<i class="fa-solid fa-pen-to-square text-indigo-600"></i> Entrada Cartesiana';
    formSubtitle.innerText = `Componentes rectangulares en [${currentUnit}] (o calculadas)`;
    badgeUnit.className = 'text-xs font-mono-math font-bold px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200';
    canvasTitle.innerText = `Lienzo GeoGebra: Sistema Cartesiano [${currentUnit}]`;
    canvasBadgeIcon.className = 'w-3 h-3 rounded-full bg-indigo-600 inline-block';
    procedureHeader.innerText = `Procedimiento Académico: Sistema Cartesiano [${currentUnit}]`;
  } else if (system === 'polar') {
    formTitle.innerHTML = '<i class="fa-solid fa-circle-notch text-amber-600"></i> Entrada Polar';
    formSubtitle.innerText = `Magnitud [${currentUnit}] y ángulo polar director θ (o calculados)`;
    badgeUnit.className = 'text-xs font-mono-math font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200';
    canvasTitle.innerText = `Lienzo GeoGebra: Sistema Polar [${currentUnit}]`;
    canvasBadgeIcon.className = 'w-3 h-3 rounded-full bg-amber-500 inline-block';
    procedureHeader.innerText = `Procedimiento Académico: Sistema Polar [${currentUnit}]`;
  } else if (system === 'geographic') {
    formTitle.innerHTML = '<i class="fa-solid fa-compass text-cyan-600"></i> Entrada Geográfica';
    formSubtitle.innerText = `Magnitud [${currentUnit}] y rumbo N/S ángulo E/W (o calculados)`;
    badgeUnit.className = 'text-xs font-mono-math font-bold px-2 py-1 rounded-lg bg-cyan-50 text-cyan-700 border border-cyan-200';
    canvasTitle.innerText = `Lienzo GeoGebra: Sistema Geográfico [${currentUnit}]`;
    canvasBadgeIcon.className = 'w-3 h-3 rounded-full bg-cyan-600 inline-block';
    procedureHeader.innerText = `Procedimiento Académico: Sistema Geográfico [${currentUnit}]`;
  }

  showInputError(null);
  updateCanvasLegend();
  renderAcademicProcedure();
  ensureVectorVisible(system);
  renderActiveCanvas();
}

function processCurrentInput() {
  originSystem = activeSystem;

  if (activeSystem === 'cartesian') {
    const inp = document.getElementById('inpCartUnit');
    if (inp && inp.value.trim()) currentUnit = inp.value.trim();
  } else if (activeSystem === 'polar') {
    const inp = document.getElementById('inpCustomUnit');
    if (inp && inp.value.trim()) currentUnit = inp.value.trim();
  } else if (activeSystem === 'geographic') {
    const inp = document.getElementById('inpGeoUnit');
    if (inp && inp.value.trim()) currentUnit = inp.value.trim();
  }

  syncUnitInputs({ cartesian: 'inpCartUnit', polar: 'inpCustomUnit', geographic: 'inpGeoUnit' }[activeSystem]);
  updateUnitBadgesInDOM();

  const inputError = validateInputs();
  showInputError(inputError);
  if (inputError) return;

  vector = computeVectorFromActiveInputs();

  const previewBox = document.getElementById('geoInterpretationPreview');
  if (previewBox) {
    previewBox.innerText = `v⃗ = (${vector.r.toFixed(2)} ${currentUnit}, ${vector.geoStr}) → ${vector.geoMeaning}`;
  }

  const cartPreview = document.getElementById('cartesianFormulaPreview');
  if (cartPreview) {
    cartPreview.innerText = vector.cartesianFormatted;
  }

  if (activeSystem !== 'cartesian') {
    document.getElementById('inpVx').value = Number(vector.x.toFixed(2));
    document.getElementById('inpVy').value = Number(vector.y.toFixed(2));
  }
  if (activeSystem !== 'polar') {
    document.getElementById('inpR').value = Number(vector.r.toFixed(2));
    document.getElementById('inpTheta').value = Number(vector.thetaDeg.toFixed(2));
  }
  if (activeSystem !== 'geographic') {
    document.getElementById('inpGeoR').value = Number(vector.r.toFixed(2));
    document.getElementById('selGeoPrimary').value = vector.geoPrimary;
    document.getElementById('inpGeoAngle').value = Number(vector.geoAngle.toFixed(2));
    document.getElementById('selGeoSecondary').value = vector.geoSecondary;
  }

  document.getElementById('sumCanonical').innerText = vector.cartesianFormatted;
  document.getElementById('sumCartesian').innerText = `P(${vector.x.toFixed(2)} ; ${vector.y.toFixed(2)}) [${currentUnit}]`;
  document.getElementById('sumPolar').innerText = `A⃗ = (${vector.r.toFixed(2)} [${currentUnit}] ; ${vector.thetaDeg.toFixed(2)}°)`;
  document.getElementById('sumGeo').innerText = `v⃗ = (${vector.r.toFixed(2)} ${currentUnit}, ${vector.geoStr})`;
  document.getElementById('sumUnit').innerText = `û = ${vector.ux.toFixed(2)}î ${vector.uy >= 0 ? '+' : '-'} ${Math.abs(vector.uy).toFixed(2)}ĵ`;

  updateCanvasLegend();
  renderAcademicProcedure();
  ensureVectorVisible(activeSystem);
  renderActiveCanvas();
}

function updateCanvasLegend() {
  const leg = document.getElementById('canvasLegend');
  if (activeSystem === 'cartesian') {
    leg.innerHTML = `<span class="text-indigo-600 font-bold">● A⃗ = Ax î + Ay ĵ [${currentUnit}]</span> &bull; <span class="text-emerald-600 font-bold">î, ĵ</span> &bull; <span class="text-amber-600 font-bold">α, β</span>`;
  } else if (activeSystem === 'polar') {
    leg.innerHTML = `<span class="text-amber-600 font-bold">● Vector r [${currentUnit}]</span> &bull; <span class="text-amber-500 font-bold">θ director</span> &bull; <span class="text-emerald-600 font-bold">φ_ref</span> &bull; <span class="text-purple-600 font-bold">û unitario</span>`;
  } else if (activeSystem === 'geographic') {
    leg.innerHTML = `<span class="text-cyan-600 font-bold">● Vector |v⃗| [${currentUnit}]</span> &bull; <span class="text-sky-600 font-bold">Rumbo ${vector.geoStr}</span> &bull; <span class="text-slate-700 font-bold">N-S-E-W</span>`;
  }
}

function loadExample() {
  if (activeSystem === 'cartesian') {
    document.getElementById('inpVx').value = 4;
    document.getElementById('inpVy').value = 3;
    document.getElementById('inpCartUnit').value = 'u';
  } else if (activeSystem === 'polar') {
    document.getElementById('inpR').value = 5;
    document.getElementById('inpTheta').value = 36.87;
    document.getElementById('inpCustomUnit').value = 'N';
  } else if (activeSystem === 'geographic') {
    document.getElementById('inpGeoR').value = 20;
    document.getElementById('inpGeoUnit').value = 'km/h';
    document.getElementById('selGeoPrimary').value = 'S';
    document.getElementById('inpGeoAngle').value = 60;
    document.getElementById('selGeoSecondary').value = 'W';
  }
  resetActiveViewport();
  processCurrentInput();
}

// ========================================================
// CLIPBOARD COPY & TOAST NOTIFICATIONS
// ========================================================
function copyProcedure() {
  const text = document.getElementById('procedureText').innerText;
  const tempTextArea = document.createElement('textarea');
  tempTextArea.value = text;
  document.body.appendChild(tempTextArea);
  tempTextArea.select();
  try {
    document.execCommand('copy');
    showToast('¡Procedimiento copiado listo para tu tarea!');
    const btn = document.getElementById('btnCopyText');
    btn.innerText = '¡Copiado con éxito!';
    setTimeout(() => { btn.innerText = 'Copiar Procedimiento'; }, 2200);
  } catch (e) {
    showToast('Error al copiar');
  }
  document.body.removeChild(tempTextArea);
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').innerText = msg;
  toast.classList.remove('translate-y-20', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');
  setTimeout(() => {
    toast.classList.add('translate-y-20', 'opacity-0');
    toast.classList.remove('translate-y-0', 'opacity-100');
  }, 2500);
}

// ========================================================
// ARRANQUE DE LA APLICACIÓN
// ========================================================
window.addEventListener('resize', () => {
  renderActiveCanvas();
});

window.onload = function() {
  setupMainCanvasInteractions();
  processCurrentInput();
  selectSystem('cartesian');
};
