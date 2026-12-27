import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateFacturaDto } from './dto/create-factura.dto';
import { UpdateFacturaDto } from './dto/update-factura.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Factura } from './entities/factura.entity';
import { Repository } from 'typeorm';
import { TipoMovimiento } from 'src/movimiento/dto/create-movimiento.dto';
import { Movimiento } from 'src/movimiento/entities/movimiento.entity';

@Injectable()
export class FacturaService {
  constructor(
    @InjectRepository(Factura)
    private readonly facturaRepository: Repository<Factura>,
  ) {}

  async create(createFacturaDto: CreateFacturaDto): Promise<Factura> {
    const factura = this.facturaRepository.create(createFacturaDto);
    return await this.facturaRepository.save(factura);
  }
  
  //Lista de facturas con su saldo
  async findAll() {
    const facturas = await this.facturaRepository.find({
      relations: {
        cliente: true,
        movimientos: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });

    return facturas.map(({ movimientos, ...factura }) => ({
      ...factura,
      total: Number(factura.total),
      saldo: this.calcularSaldo(factura.total, movimientos),
    }));
  }

  //Consultar una factura con su saldo y su historial de movimientos
  async findOne(id: number) {
    const factura = await this.facturaRepository.findOne({
      where: { id },
      relations: {
        cliente: true,
        movimientos: {
          movimientoOrigen: true,
        },
      },
      order: {
        movimientos: {
          createdAt: 'ASC',
        },
      },
    });

    if (!factura) {
      throw new NotFoundException(`No se encontró la factura con id: ${id}`);
    }
    
    return {
      ...factura,
      total: Number(factura.total),
      saldo: this.calcularSaldo(factura.total, factura.movimientos),
      movimientos: factura.movimientos.map((mov) => ({
        ...mov,
        monto: Number(mov.monto),
      })),
    };
  }

  private calcularSaldo(totalFactura: number, movimientos: Movimiento[]): number {
    const total = Number(totalFactura);

    return movimientos.reduce((saldo, mov) => {
      const monto = Number(mov.monto);
      return mov.tipo === TipoMovimiento.ABONO
        ? saldo - monto
        : saldo + monto;
    }, total);
  }

}
