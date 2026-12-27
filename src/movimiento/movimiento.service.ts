import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateMovimientoDto } from './dto/create-movimiento.dto';
import { Movimiento, TipoMovimiento } from './entities/movimiento.entity';
import { DataSource } from 'typeorm';
import { Factura } from 'src/factura/entities/factura.entity';

@Injectable()
export class MovimientoService {
  constructor(private readonly dataSource: DataSource) {}

  async registrarAbono(createMovimientoDto: CreateMovimientoDto) {
    const { facturaId, monto } = createMovimientoDto;

    if(!Number.isInteger(monto) || monto <= 0) {
      throw new BadRequestException(
        'El monto del abono debe ser un entero positivo en centavos'
      );
    }

    return await this.dataSource.transaction(async (manager) => {
      const factura = await manager.findOne(Factura, {
        where: { id: facturaId },
        lock: { mode: 'pessimistic_write'},
      });

      if(!factura) {
        throw new NotFoundException(`No se encontró la factura con id: ${facturaId}`);
      }

      const movimientos = await manager.find(Movimiento, {
        where: { factura: { id: facturaId } },
      });

      const saldoActual = this.calcularSaldo(Number(factura.total), movimientos);

      if(monto > saldoActual) {
        throw new BadRequestException(
          `El abono (${monto}) supera el saldo actual: (${saldoActual})`
        );
      }

      const nuevoAbono = manager.create(Movimiento, {
        tipo: TipoMovimiento.ABONO,
        monto,
        factura,
      });

      const guardado = await manager.save(nuevoAbono);

      return {
        ...guardado,
        monto: Number(guardado.monto),
        saldo: saldoActual - monto,
      };
    });
  }

  async revertirAbono(abonoId: number) {
    return await this.dataSource.transaction(async (manager) => {
      const abonoOriginal = await manager.findOne(Movimiento, {
        where: { id: abonoId },
        relations: { factura: true },
        lock: { mode: 'pessimistic_write' },
      });

      if(!abonoOriginal) {
        throw new NotFoundException(`No se encotró el movimiento con id: ${abonoId}`);
      }

      if(abonoOriginal.tipo !== TipoMovimiento.ABONO) {
        throw new BadRequestException('Solo se puede revertir un movimiento de tipo ABONO.');
      }

      const reversoExistente = await manager.findOne(Movimiento, {
        where: { movimientoOrigen: { id: abonoId } },
      });

      if(reversoExistente) {
        throw new ConflictException(`El abono con id: ${abonoId} ya fue revertido`);
      }

      const reverso = manager.create(Movimiento, {
        tipo: TipoMovimiento.REVERSO,
        monto: Number(abonoOriginal.monto),
        factura: abonoOriginal.factura,
        movimientoOrigen: abonoOriginal,
      });

      const guardado = await manager.save(reverso);

      return {
        ...guardado,
        monto: Number(guardado.monto)
      };
    });
  }

  private calcularSaldo(totalFactura: number, movimientos: Movimiento[]): number {
    return movimientos.reduce((saldo, mov) => {
      const monto = Number(mov.monto);
      return mov.tipo === TipoMovimiento.ABONO ? saldo - monto : saldo + monto;
    }, totalFactura);
  }
}
