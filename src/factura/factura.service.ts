import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateFacturaDto } from './dto/create-factura.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Factura } from './entities/factura.entity';
import { Repository } from 'typeorm';
import { Movimiento, TipoMovimiento } from '../movimiento/entities/movimiento.entity';
import { Cliente } from '../cliente/entities/cliente.entity';

@Injectable()
export class FacturaService {
  constructor(
    @InjectRepository(Factura)
    private readonly facturaRepository: Repository<Factura>,
    @InjectRepository(Cliente)
    private readonly clienteRepository: Repository<Cliente>,
  ) {}

  async create(createFacturaDto: CreateFacturaDto) {
    const cliente = await this.clienteRepository.findOne({
      where: { id: createFacturaDto.clienteId },
    });

    if (!cliente) {
      throw new NotFoundException(
        `No se encontró el cliente con id: ${createFacturaDto.clienteId}`,
      );
    }

    if (createFacturaDto.total <= 0) {
      throw new BadRequestException('El total de la factura debe ser mayor a cero');
    }

    const factura = this.facturaRepository.create({
      concepto: createFacturaDto.concepto,
      total: createFacturaDto.total,
      cliente,
    });

    const guardada = await this.facturaRepository.save(factura);

    return {
      ...guardada,
      total: Number(guardada.total),
      saldo: Number(guardada.total),
    };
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
