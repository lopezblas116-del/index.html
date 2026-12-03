export function progressionGuide(character) {
  const haki = character.haki || {};
  const resonance = Number(haki.resonance) || 0;
  const required = Math.max(3, 5 - Math.floor(resonance / 2));
  const victories = Math.max(0, Number(haki.survivalEvents) || 0);
  const fruit = character.fruit;
  return {
    haki: `En esta Tarjeta del Alma (RPG), Armadura y Observación requieren llegar a la Grand Line, dejar pasar al menos 30 días reales desde que comienza el progreso allí, ganar ${required} combates en la Grand Line (${victories}/${required}) y entrenar allí. El despertar no está garantizado. El Conquistador puede despertar al sobrevivir con 10% de salud o menos a un combate peligroso allí. El Haki del mundo vivo tiene progreso independiente: consultalo en Mundo · Mi Alma.`,
    fruit: fruit
      ? `${fruit.name}: el avatar no puede nadar. Sobrevivir a combates iniciados con salud crítica mejora su dominio.`
      : "En este sistema RPG, el avatar puede buscar una fruta por sí mismo o recibir un susurro para buscarla. Solo puede hallarla en alta mar, cerca de una fruta disponible, durante un naufragio excepcional (0,01% por búsqueda). Las frutas de Mundo · Reinos pertenecen a la simulación del mundo vivo y tienen progreso independiente.",
    territory: "En la soberanía local del RPG, completar una misión puede dar el control de la isla; los marines la entregan a la Marina. También se puede reclamar manualmente desde el puerto y fijar impuestos: ese botón no es una decisión autónoma. El reclamo del mundo vivo se decide por separado y aparece en la carta de la isla."
  };
}
