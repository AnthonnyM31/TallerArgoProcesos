# Despliegue Progresivo en Kubernetes con Argo Rollouts

Implementacion practica de estrategias de liberacion progresiva **Canary** y **Blue-Green** utilizando **Argo Rollouts** en Kubernetes sobre Docker Desktop.

- **Universidad:** Universidad de Las Americas - UDLA
- **Materia:** Procesos de Software
- **Estudiante:** Anthonny Mosquera
- **Repositorio:** `https://github.com/AnthonnyM31/TallerArgoProcesos.git`

## Estructura del proyecto

- `app/`: Aplicacion web ligera en Node.js con monitor visual en tiempo real estilo Argo Rollouts Demo (grilla de respuestas por color, histograma de columnas, controles `START`/`STOP`, sliders `LATENCY`/`ERROR` y medidor de distribucion de trafico en vivo).
  - `taller-rollouts:v1`: Tema azul (`#0099ff`), respuesta HTTP 200, version estable inicial.
  - `taller-rollouts:v2`: Tema verde esmeralda (`#10b981`), respuesta HTTP 200, nueva version.
  - `taller-rollouts:v3-broken`: Tema rojo de alerta (`#ef4444`), respuesta HTTP 500 para simular errores en produccion.
- `k8s/namespace.yaml`: Namespace dedicado `taller-rollouts`.
- `k8s/canary/`: Recurso `Rollout` con 5 replicas, incrementos del 20%, pausas temporizadas de 60s, pausas indefinidas de promocion manual y servicio LoadBalancer en el puerto `18080`.
- `k8s/blue-green/`: Recurso `Rollout` con `autoPromotionEnabled: false`, servicio `active` en el puerto `18081` y servicio `preview` en el puerto `18082`.
- `scripts/build-images.ps1`: Construye las tres imagenes Docker diferenciadas.
- `scripts/test-traffic.ps1`: Ejecuta lotes de peticiones HTTP frescas para medir la distribucion porcentual real y los codigos de estado.

## Guia rapida de reproduccion

### 1. Instalar Argo Rollouts y plugin CLI

```powershell
kubectl create namespace argo-rollouts
kubectl apply --server-side --force-conflicts -n argo-rollouts -f https://github.com/argoproj/argo-rollouts/releases/latest/download/install.yaml
kubectl apply -f k8s/namespace.yaml
```

### 2. Construir las imagenes locales

```powershell
.\scripts\build-images.ps1
```

### 3. Ejecutar despliegue Canary

```powershell
kubectl apply -f k8s/canary/service-canary.yaml
kubectl apply -f k8s/canary/rollout-canary.yaml
kubectl argo rollouts set image app-canary app-web=taller-rollouts:v2 -n taller-rollouts
kubectl argo rollouts promote app-canary -n taller-rollouts
.\scripts\test-traffic.ps1 -Url "http://localhost:18080/api/info" -Count 50
```

### 4. Simular problema y ejecutar rollback en Canary

```powershell
kubectl argo rollouts set image app-canary app-web=taller-rollouts:v3-broken -n taller-rollouts
.\scripts\test-traffic.ps1 -Url "http://localhost:18080/api/info" -Count 50
kubectl argo rollouts abort app-canary -n taller-rollouts
kubectl argo rollouts undo app-canary -n taller-rollouts
```

### 5. Ejecutar despliegue Blue-Green y rollback

```powershell
kubectl apply -f k8s/blue-green/services-bg.yaml
kubectl apply -f k8s/blue-green/rollout-bg.yaml
kubectl argo rollouts set image app-blue-green app-web=taller-rollouts:v2 -n taller-rollouts
kubectl argo rollouts promote app-blue-green -n taller-rollouts
```

## Monitor visual y personalizacion en vivo

- **Flujo continuo (`START` / `STOP`)**: al abrir `http://localhost:18080`, `18081` o `18082`, la interfaz envia rafagas de peticiones reales a `/api/info` y pinta cada respuesta en la grilla segun la version/color del pod que respondio, manteniendo una ventana movil de las ultimas 100 peticiones para reflejar los cambios de peso en vivo.
- **Sliders `LATENCY` y `ERROR`**: inyectan retardo (0s a 5s) o tasa de errores HTTP 500 (0% a 100%) en `/api/info` sin afectar `/healthz` ni las pruebas CLI de `test-traffic.ps1`.
- **Variables opcionales en el contenedor o build**: `APP_COLOR` (`blue`, `green`, `red`, `yellow`, `orange`, `purple`, `cyan`, `pink` o hex), `APP_TITLE`, `APP_SUBTITLE`, `APP_LATENCY_MS` y `APP_ERROR_RATE`. Tambien puedes construir versiones adicionales con `.\scripts\build-images.ps1 -Versions v4` o `docker build --build-arg APP_VERSION=v4 --build-arg APP_COLOR=yellow -t taller-rollouts:v4 ./app`.

