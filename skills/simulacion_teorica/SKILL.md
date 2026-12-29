---
name: simulacion_teorica
description: Correr simulaciones teóricas sobre builds de Torchlight: Infinite (DPS puntual, sensibilidad, Monte Carlo, comparación, what-if de parche) con lab/simulador.py.
---

# Skill: Simulación teórica

## Cuándo usar
Tras `verificacion_matematica`, para estimar rendimiento y varianza, y tras parches (what-if).

## Capacidades
1. **DPS puntual**: aplica la fórmula a un set de modificadores.
2. **Sensibilidad**: aísla impacto marginal de un modificador (+10% more vs +10% inc).
3. **Monte Carlo**: modela varianza (crítico, hit rate, rolls de affix) con N iteraciones → media, p10, p90.
4. **Comparación**: ranking de builds por DPS, EHP y "suavidad" (1/varianza).
5. **What-if de parche**: recalcula builds afectados y reporta % de cambio.

## CLI
```
python lab/simulador.py --build lab/builds_ejemplo.json
python lab/simulador.py --build <b.json> --montecarlo --n 10000
python lab/simulador.py --sensitivity <b.json>
```

## Pasos
1. Validar que el build pasó verificación matemática.
2. Elegir tipo de simulación según objetivo.
3. Reportar: DPS medio, p10/p90, EHP, contribución por bucket (para la web "Simulador").
4. Volcar resultados a `estimacion` del build y a la sección de simulación de la web.

## Salida
Tabla de resultados + JSON de contribución por bucket para gráficos en la web.
