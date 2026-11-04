-- Deja la tómbola lista otra vez después de un ENSAYO en producción.
-- Revierte solo lo que marcó la aplicación: el PREMIADO del ganador registrado
-- en SORTEO_RESULTADOS y los renglones de los intentos. No ejecutar después del sorteo real.
USE PRODUCCION;
GO

BEGIN TRANSACTION;

UPDATE R
SET PREMIADO = 0, FECHA_PREMIO = NULL
FROM dbo.NUMEROS_RIFA R
INNER JOIN dbo.SORTEO_RESULTADOS S ON S.NUMERO = R.NUMERO
WHERE S.RESULTADO = 'GANADOR';

DELETE FROM dbo.SORTEO_RESULTADOS;

COMMIT TRANSACTION;
GO
