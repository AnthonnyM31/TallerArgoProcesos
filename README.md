# Despliegue Progresivo en Kubernetes con Argo Rollouts

Implementacion practica de estrategias de liberacion progresiva **Canary** y **Blue-Green** utilizando **Argo Rollouts** en Kubernetes sobre Docker Desktop.

- **Universidad:** Universidad de Las Americas - UDLA
- **Materia:** Procesos de Software
- **Estudiante:** Anthonny Mosquera
- **Repositorio:** `https://github.com/AnthonnyM31/TallerArgoProcesos.git`

## Estructura del proyecto

- `app/`: Aplicacion web ligera en Node.js con interfaz visual diferenciada por version y probador de trafico en vivo.
  - `taller-rollouts:v1`: Tema azul, respuesta HTTP 200, version estable inicial.
  - `taller-rollouts:v2`: Tema verde esmeralda, respuesta HTTP 200, nueva version.
  - `taller-rollouts:v3-broken`: Tema rojo de alerta, respuesta HTTP 500 para simular errores en produccion.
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

