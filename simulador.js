// Simulador de Leyes de Newton - Motor de Física e Interactividad
// Desarrollado para la Página Web Educativa de Física

// Configuración de Objetos (Masa e Iconografía)
const objectConfig = {
    'carro': { mass: 50, color: '#e74c3c', name: 'Carro de carga', icon: '🛒' },
    'persona': { mass: 70, color: '#f39c12', name: 'Persona', icon: '🚶' },
    'caja': { mass: 20, color: '#3498db', name: 'Caja de madera', icon: '📦' },
    'coche': { mass: 1200, color: '#9b59b6', name: 'Coche deportivo', icon: '🏎️' }
};

// Configuración de coeficientes de fricción (Incluye roce cero)
const frictionConfig = {
    'none': { coefficient: 0.00, label: 'Sin Fricción (Roce Cero)' },
    'low': { coefficient: 0.08, label: 'Bajo (Hielo)' },
    'medium': { coefficient: 0.35, label: 'Medio (Cemento)' },
    'high': { coefficient: 0.65, label: 'Alto (Asfalto húmedo)' }
};

// Constantes físicas
const GRAVITY = 9.81; // m/s²

// Estado físico de la simulación
let mass = 50;
let appliedForce = 100;
let frictionCoefficient = 0.35;
let velocity = 0; // m/s
let position = 0; // m
let acceleration = 0;
let frictionForce = 0;
let netForce = 0;

// Variables de control de tiempo, reproducción y animación
let isRunning = false; // Estado de ejecución
let experimentDuration = 10; // Segundos (o 'continuous')
let lastTimestamp = null;
let animationFrameId = null;
let graphPoints = []; // Historial de datos para el gráfico
let simTime = 0; // Tiempo acumulado del experimento en segundos

// Elementos del DOM
let objectSelect;
let forceSlider;
let frictionSelect;
let durationSelect;
let forceValueDisplay;
let massDisplay;
let forceDisplay;
let frictionDisplay;
let netForceDisplay;
let accelerationDisplay;
let velocityDisplay;
let maxFrictionDisplay;
let playButton;
let objVisual;
let forceArrow;
let frictionArrow;
let activeLawsList;
let motionCanvas;
let motionCtx;

// Inicialización cuando el DOM está listo
document.addEventListener('DOMContentLoaded', () => {
    cacheDOMElements();
    setupEventListeners();
    resetSimulation();
    
    // Iniciar el loop de animación constante
    lastTimestamp = performance.now();
    animationFrameId = requestAnimationFrame(simulationLoop);
});

// Cachear referencias del DOM
function cacheDOMElements() {
    objectSelect = document.getElementById('object-type');
    forceSlider = document.getElementById('applied-force');
    frictionSelect = document.getElementById('friction-level');
    durationSelect = document.getElementById('experiment-duration');
    forceValueDisplay = document.getElementById('force-value');
    
    massDisplay = document.getElementById('mass-display');
    forceDisplay = document.getElementById('force-display');
    frictionDisplay = document.getElementById('friction-display');
    netForceDisplay = document.getElementById('net-force-display');
    accelerationDisplay = document.getElementById('acceleration-display');
    velocityDisplay = document.getElementById('velocity-display');
    maxFrictionDisplay = document.getElementById('max-friction-display');
    
    playButton = document.getElementById('btn-toggle-play');
    objVisual = document.getElementById('obj-visual');
    forceArrow = document.getElementById('force-arrow');
    frictionArrow = document.getElementById('friction-arrow');
    activeLawsList = document.getElementById('active-laws');
    
    motionCanvas = document.getElementById('motion-graph');
    if (motionCanvas) {
        motionCtx = motionCanvas.getContext('2d');
    }
}

// Configurar los manejadores de eventos
function setupEventListeners() {
    if (objectSelect) {
        objectSelect.addEventListener('change', () => {
            updateObjectProperties();
            resetSimulation();
        });
    }
    
    if (forceSlider) {
        forceSlider.addEventListener('input', () => {
            appliedForce = parseInt(forceSlider.value);
            if (forceValueDisplay) {
                forceValueDisplay.textContent = `${appliedForce} N`;
            }
            // Actualizar fuerzas visuales en reposo si está pausado
            if (!isRunning) {
                calculateFrictionAndNetForce();
                updateUI(0);
            }
        });
    }
    
    if (frictionSelect) {
        frictionSelect.addEventListener('change', () => {
            updateFrictionCoefficient();
            // Actualizar fuerzas visuales en reposo si está pausado
            if (!isRunning) {
                calculateFrictionAndNetForce();
                updateUI(0);
            }
        });
    }
    
    if (durationSelect) {
        durationSelect.addEventListener('change', () => {
            updateExperimentDuration();
            resetSimulation();
        });
    }
}

// Actualizar propiedades del objeto seleccionado
function updateObjectProperties() {
    const selectedObj = objectConfig[objectSelect.value];
    if (selectedObj) {
        mass = selectedObj.mass;
        if (massDisplay) massDisplay.textContent = `${mass} kg`;
        
        // Estilizar y configurar el avatar del objeto
        if (objVisual) {
            objVisual.style.backgroundColor = selectedObj.color;
            objVisual.innerHTML = `<span class="object-emoji">${selectedObj.icon}</span><span class="object-weight">${mass}kg</span>`;
        }
    }
}

// Actualizar el coeficiente de fricción
function updateFrictionCoefficient() {
    const selectedFriction = frictionConfig[frictionSelect.value];
    if (selectedFriction) {
        frictionCoefficient = selectedFriction.coefficient;
    }
}

// Actualizar la duración seleccionada para el experimento
function updateExperimentDuration() {
    if (durationSelect) {
        const val = durationSelect.value;
        if (val === 'continuous') {
            experimentDuration = 'continuous';
        } else {
            experimentDuration = parseInt(val);
        }
    }
}

// Alternar reproducción / pausa
window.togglePlay = function() {
    if (isRunning) {
        // Pausar
        isRunning = false;
        updatePlayButtonUI();
    } else {
        // Si el experimento de tiempo fijo ya terminó, reiniciar automáticamente
        if (experimentDuration !== 'continuous' && simTime >= experimentDuration) {
            resetSimulation();
        }
        // Iniciar / Reanudar
        isRunning = true;
        lastTimestamp = performance.now();
        updatePlayButtonUI();
    }
};

// Actualizar aspecto visual del botón Play/Pause
function updatePlayButtonUI() {
    if (!playButton) return;
    if (isRunning) {
        playButton.innerHTML = '⏸ Pausar Simulación';
        playButton.className = 'btn-play paused';
    } else {
        playButton.innerHTML = '▶ Iniciar Experimento';
        playButton.className = 'btn-play';
    }
}

// Bucle principal de la simulación
function simulationLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.1);
    lastTimestamp = timestamp;

    if (isRunning) {
        updatePhysics(dt);
        
        // Comprobar si hemos alcanzado la duración máxima configurada
        if (experimentDuration !== 'continuous' && simTime >= experimentDuration) {
            simTime = experimentDuration;
            isRunning = false;
            updatePlayButtonUI();
        }
    } else {
        // Si está pausado/detenido, recalcular fuerzas estáticas basadas en los controles
        calculateFrictionAndNetForce();
    }

    updateUI(dt);
    
    animationFrameId = requestAnimationFrame(simulationLoop);
}

// Sub-fórmula estática para cálculos en reposo/pausado
function calculateFrictionAndNetForce() {
    const normalForce = mass * GRAVITY;
    const maxFrictionForce = frictionCoefficient * normalForce;

    if (velocity === 0) {
        if (appliedForce <= maxFrictionForce) {
            frictionForce = appliedForce;
            netForce = 0;
            acceleration = 0;
        } else {
            frictionForce = maxFrictionForce;
            netForce = appliedForce - frictionForce;
            acceleration = netForce / mass;
        }
    } else {
        frictionForce = maxFrictionForce;
        netForce = appliedForce - frictionForce;
        acceleration = netForce / mass;
    }
}

// Lógica de cálculo físico continuo
function updatePhysics(dt) {
    calculateFrictionAndNetForce();
    
    if (velocity > 0 || acceleration > 0) {
        // Integrar velocidad
        velocity += acceleration * dt;
        
        // Si la fricción detiene completamente el objeto al desacelerar
        if (velocity < 0) {
            velocity = 0;
            acceleration = 0;
            netForce = 0;
            calculateFrictionAndNetForce(); // recalcular con velocidad 0
        }
    }

    // Integrar posición (desplazamiento en la pista simulada)
    position += velocity * dt;
    simTime += dt;
}

// Actualizar la interfaz visual con los datos físicos
function updateUI(dt) {
    // 1. Actualizar textos de resultados en la tabla
    if (forceDisplay) forceDisplay.textContent = `${appliedForce} N`;
    
    // Calcular y actualizar fricción estática máxima
    if (maxFrictionDisplay) {
        const maxFriction = frictionCoefficient * mass * GRAVITY;
        maxFrictionDisplay.textContent = `${Math.round(maxFriction)} N`;
    }
    
    if (frictionDisplay) frictionDisplay.textContent = `${Math.round(frictionForce)} N`;
    
    if (netForceDisplay) {
        const netF = Math.round(netForce);
        if (netF > 0) {
            netForceDisplay.textContent = `+${netF} N (Derecha)`;
            netForceDisplay.style.color = '#2ecc71';
        } else if (netF < 0) {
            netForceDisplay.textContent = `${netF} N (Izquierda)`;
            netForceDisplay.style.color = '#e74c3c';
        } else {
            netForceDisplay.textContent = `0 N (Equilibrio)`;
            netForceDisplay.style.color = '#cbd5e1';
        }
    }
    
    if (accelerationDisplay) accelerationDisplay.textContent = `${acceleration.toFixed(2)} m/s²`;
    if (velocityDisplay) velocityDisplay.textContent = `${velocity.toFixed(2)} m/s`;

    // 2. Animar el escenario simulado (desplazamiento de fondo)
    const simCanvas = document.getElementById('sim-canvas');
    if (simCanvas && velocity > 0 && isRunning) {
        const scrollSpeed = position * 40; // Factor de escala
        simCanvas.style.backgroundPositionX = `${-scrollSpeed % 1000}px`;
    }

    // Darle una inclinación al objeto basada en la aceleración (efecto inercial)
    if (objVisual) {
        const leanAngle = isRunning ? Math.min(Math.max(acceleration * -1.5, -15), 15) : 0;
        const wheelShake = isRunning && velocity > 0 ? Math.sin(simTime * 25) * 1.5 : 0;
        objVisual.style.transform = `rotate(${leanAngle}deg) translateY(${wheelShake}px)`;
    }

    // 3. Ajustar flechas de vectores de fuerza de forma dinámica
    // Fuerza aplicada (Naranja, apunta a la derecha)
    if (forceArrow) {
        const forceLength = Math.min(appliedForce * 0.4, 180);
        if (appliedForce > 0) {
            forceArrow.style.width = `${forceLength}px`;
            forceArrow.style.opacity = '1';
            forceArrow.style.display = 'flex';
        } else {
            forceArrow.style.display = 'none';
        }
    }

    // Fuerza de fricción (Roja, apunta a la izquierda, opuesta al movimiento/fuerza)
    if (frictionArrow) {
        const frictionLength = Math.min(frictionForce * 0.4, 180);
        if (frictionForce > 0) {
            frictionArrow.style.width = `${frictionLength}px`;
            frictionArrow.style.opacity = '1';
            frictionArrow.style.display = 'flex';
        } else {
            frictionArrow.style.display = 'none';
        }
    }

    // 4. Actualizar estado de las Leyes Activas
    updateActiveLawsChecklist();

    // 5. Registrar y graficar datos
    if (isRunning) {
        recordGraphData();
    }
    drawMotionGraph();
}

// Evaluar y tachar las leyes que están operando físicamente en tiempo real
function updateActiveLawsChecklist() {
    if (!activeLawsList) return;
    
    let lawsHTML = '';

    // Primera Ley (Inercia)
    if (Math.abs(netForce) < 0.1) {
        if (velocity === 0) {
            lawsHTML += `<li><span class="law-status active">✅</span> <strong>Primera Ley (Inercia):</strong> El cuerpo está en reposo ya que las fuerzas aplicadas y de fricción se anulan mutuamente (ΣF = 0).</li>`;
        } else {
            lawsHTML += `<li><span class="law-status active">✅</span> <strong>Primera Ley (Inercia):</strong> El cuerpo se mueve con velocidad constante en línea recta por inercia (ΣF = 0, fricción compensada).</li>`;
        }
    } else {
        lawsHTML += `<li><span class="law-status inactive">⏳</span> <strong>Primera Ley (Inercia):</strong> No activa. Hay una fuerza neta actuando sobre el cuerpo, por lo tanto su velocidad está cambiando.</li>`;
    }

    // Segunda Ley (Aceleración)
    if (Math.abs(netForce) >= 0.1 && acceleration > 0) {
        lawsHTML += `<li><span class="law-status active">✅</span> <strong>Segunda Ley (Aceleración):</strong> El cuerpo experimenta una aceleración de ${acceleration.toFixed(2)} m/s² proporcional a la fuerza neta resultante (a = F_neta / m).</li>`;
    } else {
        lawsHTML += `<li><span class="law-status inactive">⏳</span> <strong>Segunda Ley (Aceleración):</strong> No activa. Las fuerzas están equilibradas (F_neta = 0), no hay aceleración.</li>`;
    }

    // Tercera Ley (Acción-Reacción)
    if (appliedForce > 0 || frictionForce > 0) {
        lawsHTML += `<li><span class="law-status active">✅</span> <strong>Tercera Ley (Acción-Reacción):</strong> El objeto empuja el suelo hacia atrás, y el suelo reacciona empujando el objeto con la misma fuerza hacia adelante. Asimismo, la superficie ejerce una fuerza Normal igual y opuesta al Peso del objeto.</li>`;
    } else {
        lawsHTML += `<li><span class="law-status inactive">⏳</span> <strong>Tercera Ley (Acción-Reacción):</strong> No activa (Sin interacción de fuerzas).</li>`;
    }

    activeLawsList.innerHTML = lawsHTML;
}

// Registrar datos para el gráfico temporal
function recordGraphData() {
    // Registrar puntos con un delta de 0.05 segundos
    if (graphPoints.length === 0 || simTime - graphPoints[graphPoints.length - 1].time > 0.05) {
        graphPoints.push({
            time: simTime,
            velocity: velocity,
            acceleration: acceleration
        });
        
        // Si es una simulación continua, mantener solo los últimos 120 puntos (ventana móvil)
        if (experimentDuration === 'continuous' && graphPoints.length > 120) {
            graphPoints.shift();
        }
    }
}

// Dibujar el gráfico dinámico de velocidad en el Canvas
function drawMotionGraph() {
    if (!motionCanvas || !motionCtx) return;

    const width = motionCanvas.width;
    const height = motionCanvas.height;
    
    // Limpiar canvas
    motionCtx.clearRect(0, 0, width, height);

    // Fondo del gráfico
    motionCtx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    motionCtx.fillRect(0, 0, width, height);

    // Configurar bordes y rejilla
    const paddingLeft = 45;
    const paddingBottom = 35;
    const paddingTop = 20;
    const paddingRight = 20;
    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    // Dibujar líneas de cuadrícula
    motionCtx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    motionCtx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
        // Horizontales
        const y = paddingTop + (chartHeight / 4) * i;
        motionCtx.beginPath();
        motionCtx.moveTo(paddingLeft, y);
        motionCtx.lineTo(width - paddingRight, y);
        motionCtx.stroke();

        // Verticales
        const x = paddingLeft + (chartWidth / 4) * i;
        motionCtx.beginPath();
        motionCtx.moveTo(x, paddingTop);
        motionCtx.lineTo(x, height - paddingBottom);
        motionCtx.stroke();
    }

    // Dibujar ejes principales
    motionCtx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    motionCtx.lineWidth = 1.5;
    motionCtx.beginPath();
    // Eje X (Tiempo)
    motionCtx.moveTo(paddingLeft, height - paddingBottom);
    motionCtx.lineTo(width - paddingRight, height - paddingBottom);
    // Eje Y (Velocidad)
    motionCtx.moveTo(paddingLeft, paddingTop);
    motionCtx.lineTo(paddingLeft, height - paddingBottom);
    motionCtx.stroke();

    // Dibujar etiquetas y escala del eje X (Tiempo)
    motionCtx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    motionCtx.font = '10px sans-serif';
    motionCtx.textAlign = 'center';
    
    if (experimentDuration === 'continuous') {
        motionCtx.fillText('Tiempo ➔ (Historial continuo)', paddingLeft + chartWidth / 2, height - 6);
    } else {
        // Dibujar marcas numéricas en el eje X
        motionCtx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        motionCtx.fillText('0s', paddingLeft, height - paddingBottom + 12);
        motionCtx.fillText(`${(experimentDuration / 2).toFixed(0)}s`, paddingLeft + chartWidth / 2, height - paddingBottom + 12);
        motionCtx.fillText(`${experimentDuration.toFixed(0)}s`, paddingLeft + chartWidth, height - paddingBottom + 12);
        
        motionCtx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        motionCtx.fillText('Tiempo (t)', paddingLeft + chartWidth / 2, height - 6);
    }
    
    // Dibujar etiqueta del eje Y (Velocidad)
    motionCtx.save();
    motionCtx.translate(15, paddingTop + chartHeight / 2);
    motionCtx.rotate(-Math.PI / 2);
    motionCtx.fillText('Velocidad (m/s)', 0, 0);
    motionCtx.restore();

    // Encontrar rango máximo de velocidad para escalar el eje Y
    let maxVal = 10;
    graphPoints.forEach(p => {
        if (p.velocity > maxVal) {
            maxVal = p.velocity;
        }
    });
    maxVal = Math.ceil(maxVal * 1.15); // Añadir 15% de margen superior

    // Dibujar valores del eje Y
    motionCtx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    motionCtx.textAlign = 'right';
    motionCtx.textBaseline = 'middle';
    motionCtx.fillText('0', paddingLeft - 5, height - paddingBottom);
    motionCtx.fillText((maxVal / 2).toFixed(1), paddingLeft - 5, paddingTop + chartHeight / 2);
    motionCtx.fillText(maxVal.toFixed(1), paddingLeft - 5, paddingTop);

    // Dibujar la curva de datos si hay suficientes puntos
    if (graphPoints.length > 1) {
        motionCtx.beginPath();
        
        // Mapear los puntos al plano del canvas
        const pointsMapped = graphPoints.map((p, index) => {
            let x;
            if (experimentDuration === 'continuous') {
                // Escala fija basada en índice (ventana deslizante)
                x = paddingLeft + (index / (graphPoints.length - 1)) * chartWidth;
            } else {
                // Escala proporcional basada en el tiempo real registrado
                x = paddingLeft + (p.time / experimentDuration) * chartWidth;
            }
            const y = height - paddingBottom - (p.velocity / maxVal) * chartHeight;
            return { x, y };
        });

        // Crear trazo de línea continua
        motionCtx.moveTo(pointsMapped[0].x, pointsMapped[0].y);
        for (let i = 1; i < pointsMapped.length; i++) {
            const xc = (pointsMapped[i - 1].x + pointsMapped[i].x) / 2;
            const yc = (pointsMapped[i - 1].y + pointsMapped[i].y) / 2;
            motionCtx.quadraticCurveTo(pointsMapped[i - 1].x, pointsMapped[i - 1].y, xc, yc);
        }
        motionCtx.lineTo(pointsMapped[pointsMapped.length - 1].x, pointsMapped[pointsMapped.length - 1].y);
        
        // Estilo de la línea (azul/celeste moderno de velocidad)
        motionCtx.strokeStyle = '#3498db';
        motionCtx.lineWidth = 2.5;
        motionCtx.shadowColor = 'rgba(52, 152, 219, 0.4)';
        motionCtx.shadowBlur = 4;
        motionCtx.stroke();
        motionCtx.shadowBlur = 0; // Resetear sombra

        // Dibujar el degradado bajo la curva
        const fillGrad = motionCtx.createLinearGradient(0, paddingTop, 0, height - paddingBottom);
        fillGrad.addColorStop(0, 'rgba(52, 152, 219, 0.25)');
        fillGrad.addColorStop(1, 'rgba(52, 152, 219, 0.0)');
        
        motionCtx.beginPath();
        motionCtx.moveTo(paddingLeft, height - paddingBottom);
        motionCtx.lineTo(pointsMapped[0].x, pointsMapped[0].y);
        for (let i = 1; i < pointsMapped.length; i++) {
            const xc = (pointsMapped[i - 1].x + pointsMapped[i].x) / 2;
            const yc = (pointsMapped[i - 1].y + pointsMapped[i].y) / 2;
            motionCtx.quadraticCurveTo(pointsMapped[i - 1].x, pointsMapped[i - 1].y, xc, yc);
        }
        motionCtx.lineTo(pointsMapped[pointsMapped.length - 1].x, pointsMapped[pointsMapped.length - 1].y);
        motionCtx.lineTo(pointsMapped[pointsMapped.length - 1].x, height - paddingBottom);
        motionCtx.closePath();
        motionCtx.fillStyle = fillGrad;
        motionCtx.fill();
    }

    // Dibujar cronómetro e info en la esquina
    motionCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    motionCtx.font = 'bold 11px monospace';
    motionCtx.textAlign = 'right';
    motionCtx.textBaseline = 'top';
    const durationLabel = experimentDuration === 'continuous' ? '∞' : `${experimentDuration}s`;
    motionCtx.fillText(`Tiempo: ${simTime.toFixed(2)}s / ${durationLabel}`, width - paddingRight, paddingTop - 12);
    
    // Dibujar valor de la velocidad (actual o final)
    const isFinished = (experimentDuration !== 'continuous' && simTime >= experimentDuration);
    motionCtx.fillStyle = isFinished ? '#2ecc71' : '#3498db'; // Verde si finalizó, celeste/azul si corre
    const velLabel = isFinished ? 'Vel. Final' : 'Velocidad';
    motionCtx.fillText(`${velLabel}: ${velocity.toFixed(2)} m/s`, width - paddingRight, paddingTop + 2);
}

// Reiniciar la simulación física
window.resetSimulation = function() {
    velocity = 0;
    position = 0;
    acceleration = 0;
    netForce = 0;
    simTime = 0;
    graphPoints = [];
    isRunning = false;
    
    updatePlayButtonUI();
    
    // Restablecer el desplazamiento de fondo en CSS
    const simCanvas = document.getElementById('sim-canvas');
    if (simCanvas) {
        simCanvas.style.backgroundPositionX = '0px';
    }

    if (objVisual) {
        objVisual.style.transform = 'rotate(0deg) translateY(0px)';
    }

    updateObjectProperties();
    updateFrictionCoefficient();
    updateExperimentDuration();
};
