# frontend-social-engine

## Correr con Docker

El `Dockerfile` compila con Vite y sirve el resultado con nginx. Las variables `VITE_*` se fijan al compilar, así que se pasan con `--build-arg` (ver `.env.example`):

```bash
docker build -t social-engine-front \
  --build-arg VITE_CLERK_PUBLISHABLE_KEY=pk_test_... \
  --build-arg VITE_API_URL=http://localhost:8000 .
docker run --rm -p 8080:80 social-engine-front   # http://localhost:8080
```

Si cambia una variable, hay que volver a construir la imagen. El backend tiene que aceptar ese origen en `CORS_ORIGINS`, y el origen también tiene que estar permitido en Clerk.
