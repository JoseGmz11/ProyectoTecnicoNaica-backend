import { IsInt, IsPositive } from 'class-validator';

export class CreateMovimientoDto {
  @IsInt({ message: 'El ID de la factura debe ser un número entero.' })
  @IsPositive({ message: 'El ID de la factura debe ser mayor a cero.' })
  facturaId!: number;

  @IsInt({ message: 'El monto debe ser un número entero en centavos.' })
  @IsPositive({ message: 'El monto del abono debe ser mayor a cero.' })
  monto!: number;
}
