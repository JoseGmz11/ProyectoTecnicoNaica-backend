import { IsInt, IsNotEmpty, IsPositive, IsString, MaxLength } from 'class-validator';

export class CreateFacturaDto {
  @IsString({ message: 'El concepto debe ser un texto.' })
  @IsNotEmpty({ message: 'El concepto es obligatorio.' })
  @MaxLength(255)
  concepto!: string;

  @IsInt({ message: 'El total debe ser un número entero en centavos.' })
  @IsPositive({ message: 'El total debe ser mayor a cero.' })
  total!: number;

  @IsInt({ message: 'El ID del cliente debe ser un número entero.' })
  @IsPositive({ message: 'El ID del cliente debe ser mayor a cero.' })
  clienteId!: number;
}
