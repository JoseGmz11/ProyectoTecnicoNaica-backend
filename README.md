### INSTALACIÓN, EJECUCIÓN Y PRUEBA DEL PROYECTO (backend)

1. Requisitos:
- Node.js (v18 o superior)
- PostgreSQL instalado y en ejecución

2. Clonar el repositorio e instalar dependencias:

```bash
git clone [https://github.com/JoseGmz11/ProyectoTecnicoNaica-backend.git](https://github.com/JoseGmz11/ProyectoTecnicoNaica-backend.git)

$ cd ProyectoTecnicoNaica-backend

$ npm install
```

3. Configurar variables de entorno .env (ver archivo `.env.example`).

4. Ejecutar el proyecto:
	
```bash
$ npm run start:dev
```

### PRUEBAS
- Todas las pruebas:

```bash
$ npm run test
```

- Correr prueba automatizada de la 1:

```bash
$ npm run test -- factura.service.spec.ts
```

- Correr las pruebas automatizadas de las reglas 3, 4, 5, 6 y 7:

```bash
$ npm run test -- movimiento.service.spec.ts
```

### MODELO DE BASE DE DATOS

```mermaid
erDiagram
    CLIENTES ||--o{ FACTURAS : "tiene"
    FACTURAS ||--o{ MOVIMIENTOS : "registra"
    MOVIMIENTOS |o--o| MOVIMIENTOS : "revierte"

    CLIENTES {
        int id PK
        string nombre
        string telefono
        string correo
    }
    FACTURAS {
        int id PK
        string concepto
        bigint total
        int cliente_id FK
    }
    MOVIMIENTOS {
        int id PK
        enum tipo
        bigint monto
        int movimiento_origen_id FK
        int factura_id FK
    }
```

### USO DE IA

- La herramienta de IA que utilicé fue Gemini (Helium), principalmente para realizar consultas breves sobre el manejo de peticiones simultáneas y cómo evitarlas mediante bloqueos pesimistas ( `lock: {mode: 'pessimistic_write'}` ). 
- Además me apoyé para la configuración de TypeORM con PostgreSQL y en la implementación de las pruebas automatizadas con Jest para validar las reglas de negocio.
- Finalmente la utilicé para obtener contexto acerca del framework de Next.js, me ayudó en el consumo de la API del backend y por último a aplicar un diseño sencillo usando clases de Tailwind CSS.
- **Algo que rechacé de la IA:** Rechacé la estructura de carpetas inicial para el frontend, en lugar de colocar la lista directamente en la raíz, dejé `page.tsx` y `layout.tsx` como contenedores principales de la aplicación y creé la carpeta `facturas/` con `facturas/page.tsx` (lista de facturas) y `facturas/[id]/page.tsx` (detalle con historial de movimientos y formulario de abono), con el objetivo de familiarizarme con la modularización por rutas en Next.js. 

### DECISIONES PRICIPALES QUE TOMÉ

- Decidí agregar la entidad 'Cliente' sin exponer operaciones CRUD, en su lugar, implementé el método `seedClientes` para poblar automáticamente la base de datos con 3 clientes ficticios. Esto permite cumplir con la regla de negocio 1 (*una factura tiene cliente, concepto y total*). Al registrar una factura se almacena la llave foránea (`cliente_id`), de modo que al consultarlas se devuelven junto con el objeto `cliente` y sus datos asociados.
- Declaré los campos `monto`, `saldo` y `total` como `bigint` para guardar los valores en centavos y garantizar cálculos exactos sin problemas de redondeo. 

### ¿qué pasa si llegan dos abonos a la misma factura al mismo tiempo?

- **RESPUESTA**: Al llegar el registro a la misma vez de los dos abonos se realiza la validación si el monto del abono es mayor al saldo, al ser falso ambos, insertan su respectivo movimiento, dando un resultado corrupto, el la base de datos quedan registrados ambos abonos dejando el saldo incorrecto.

### Lo que quedó pendiente y lo que mejorarías con más tiempo

- Implemertar filtros que permitan buscar facturas por cliente o por estado, agregaría un estado a la factura (pendiente/liquidado).
- Agregar vistas para dar de alta clientes y facturas desde la interfaz web.