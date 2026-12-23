# GitHub Actions Setup Summary

## ✅ Actions Configuradas

Se han creado 6 nuevos workflows de GitHub Actions para automatizar testing, seguridad y calidad de código:

### 1. 📊 Enhanced Coverage Report (`coverage.yml`)
- **Trigger:** Push a main/develop, Pull Requests
- **Función:** Genera reportes de cobertura y comenta en PRs
- **Visualización:** Badge en README + comentarios automáticos en PRs

### 2. 🔒 Dependency Review (`dependency-review.yml`)
- **Trigger:** Pull Requests
- **Función:** Revisa cambios en dependencias por vulnerabilidades
- **Visualización:** Comentarios en PRs con alertas de seguridad

### 3. 🛡️ CodeQL Security Analysis (`codeql.yml`)
- **Trigger:** Push, PRs, Semanal (lunes)
- **Función:** Análisis de seguridad del código
- **Visualización:** Badge en README + Security tab en GitHub

### 4. 🚀 Auto Release (`release.yml`)
- **Trigger:** Cada PR mergeado a main (vía `auto-version-bump.yml`), o push a main que cambia la versión
- **Función:** Prueba, publica a npm y crea el release en GitHub automáticamente
- **Requisito:** npm Trusted Publisher de `@bonloujs/core` (sin token)

### 5. 📦 Bundle Size Check (`bundle-size.yml`)
- **Trigger:** Pull Requests
- **Función:** Calcula y reporta tamaño del bundle
- **Visualización:** Comentarios en PRs con breakdown de tamaños

### 6. 🧹 Stale Issues Management (`stale.yml`)
- **Trigger:** Diario (medianoche)
- **Función:** Auto-cierra issues/PRs inactivos
- **Configuración:** 60 días para issues, 30 para PRs

## 📊 Badges Agregados al README

Los siguientes badges ahora aparecen en el README principal:

- ✅ **CI Status** - Estado de tests en Node 18/20/22
- ✅ **Coverage** - Porcentaje de cobertura de código
- ✅ **CodeQL** - Estado de análisis de seguridad
- ✅ **npm version** - Versión actual en npm
- ✅ **npm downloads** - Descargas mensuales
- ✅ **License** - MIT
- ✅ **Node.js Version** - Versión mínima requerida
- ✅ **TypeScript** - Versión de TypeScript

## 🔧 Configuración Necesaria

### Secrets Requeridos

Agrega estos secrets en: **Settings → Secrets and variables → Actions**

1. **`CODECOV_TOKEN`** (opcional, para coverage detallado)
   - Ve a codecov.io
   - Agrega tu repositorio
   - Copia el token a GitHub Secrets

### npm Trusted Publisher (para auto-release)

No hay token de npm. En npmjs.com → `@bonloujs/core` → Settings → Trusted Publisher → GitHub Actions (distingue mayúsculas):

| Campo | Valor |
|-------|-------|
| Organization or user | `sebamar88` |
| Repository | `Bonlou` |
| Workflow filename | `release.yml` |
| Environment name | `prd` |

El paquete debe existir en npm antes: la primera publicación es manual.

### Permisos del Repositorio

Verifica en **Settings → Actions → General → Workflow permissions**:
- ✅ Read and write permissions
- ✅ Allow GitHub Actions to create and approve pull requests

## 📈 Visualización en PRs

Cuando crees un Pull Request, verás automáticamente:

1. **✅ Checks** - Estado de CI, tests, linting
2. **💬 Comentarios automáticos:**
   - 📊 Reporte de cobertura con porcentaje
   - 📦 Tamaño del bundle con breakdown
   - 🔒 Alertas de seguridad en dependencias

## 🎯 Próximos Pasos

1. **Hacer commit de los workflows:**
   ```bash
   git add .github/workflows/
   git commit -m "feat: add GitHub Actions workflows for CI/CD"
   git push
   ```

2. **Configurar secrets:**
   - Configura el Trusted Publisher de npm para auto-release
   - Opcionalmente `CODECOV_TOKEN` para coverage

3. **Crear un PR de prueba:**
   - Los workflows se ejecutarán automáticamente
   - Verás badges y comentarios en acción

4. **Actualizar README:**
   - Los badges ya están agregados
   - Se actualizarán automáticamente con cada push

## 📚 Documentación

Ver `.github/workflows/README.md` para:
- Detalles de cada workflow
- Opciones de configuración
- Troubleshooting
- Mejores prácticas
