-- Registro de la tómbola: un renglón por cada uno de los 3 intentos.
-- Sirve de auditoría, excluye las acciones ya sorteadas y permite restaurar
-- la pantalla si se recarga la página durante el evento.
USE PRODUCCION;
GO

IF OBJECT_ID(N'dbo.SORTEO_RESULTADOS', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.SORTEO_RESULTADOS (
    ID                  INT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_SORTEO_RESULTADOS PRIMARY KEY,
    INTENTO             TINYINT     NOT NULL CONSTRAINT UQ_SORTEO_RESULTADOS_INTENTO UNIQUE
                                             CONSTRAINT CK_SORTEO_RESULTADOS_INTENTO CHECK (INTENTO BETWEEN 1 AND 3),
    NUMERO              VARCHAR(5)  NOT NULL CONSTRAINT UQ_SORTEO_RESULTADOS_NUMERO UNIQUE,
    RESULTADO           VARCHAR(10) NOT NULL CONSTRAINT CK_SORTEO_RESULTADOS_RESULTADO
                                             CHECK (RESULTADO IN ('ELIMINADO', 'GANADOR')),
    TOTAL_PARTICIPANTES INT         NOT NULL, -- acciones disponibles al momento del giro
    POSICION            INT         NOT NULL, -- posición elegida al azar (0 .. TOTAL_PARTICIPANTES - 1, orden por NUMERO)
    FECHA               DATETIME    NOT NULL CONSTRAINT DF_SORTEO_RESULTADOS_FECHA DEFAULT (GETDATE()),
    IP                  VARCHAR(64) NULL
  );
END
GO

-- Permisos mínimos si la aplicación NO usa un usuario administrador.
-- Reemplace [usuario_app] por el login configurado en DB_SQL_USERNAME.
-- GRANT SELECT, INSERT ON dbo.SORTEO_RESULTADOS TO [usuario_app];
-- GRANT SELECT ON dbo.NUMEROS_RIFA TO [usuario_app];
-- GRANT UPDATE (PREMIADO, FECHA_PREMIO) ON dbo.NUMEROS_RIFA TO [usuario_app];
-- GO
