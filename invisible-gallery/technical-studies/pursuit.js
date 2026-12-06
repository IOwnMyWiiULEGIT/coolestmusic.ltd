const controls = document.getElementById('pursuit-controls');
const progress = document.getElementById('impact-progress');
const position = document.getElementById('vehicle-position');
const impacts = document.querySelectorAll('#pursuit-impacts ellipse');
const vehicle = document.getElementById('pursuit-vehicle');

function updateImpacts() {
  const visibleCount = Number(progress.value);
  impacts.forEach((impact, index) => {
    impact.setAttribute('visibility', index < visibleCount ? 'visible' : 'hidden');
  });
}

function updateVehicle() {
  vehicle.setAttribute('transform', `translate(${320 + Number(position.value)} 273)`);
}

progress.addEventListener('input', updateImpacts);
position.addEventListener('input', updateVehicle);
updateImpacts();
updateVehicle();
controls.hidden = false;
