import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Cliente } from './entities/cliente.entity';
import { Repository } from 'typeorm';

@Injectable()
export class ClienteService implements OnModuleInit{
  constructor(
    @InjectRepository(Cliente)
    private readonly clienteRepository: Repository<Cliente>,
  ) {}

  async onModuleInit() {
    await this.seedClientes();
  }

  private async seedClientes() {
    const count = await this.clienteRepository.count();
    if (count > 0) return;

    const clientesIniciales: CreateClienteDto[] = [
      {
        nombre: 'Juan Pérez',
        telefono: '7771234567',
        correo: 'juan.perez@ejemplo.com',
      },
      {
        nombre: 'María García',
        telefono: '7779876543',
        correo: 'maria.garcia@ejemplo.com',
      },
      {
        nombre: 'Carlos López',
        telefono: '7774567890',
        correo: 'carlos.lopez@ejemplo.com',
      },
    ];

    await this.clienteRepository.save(clientesIniciales);
  }

  async create(createClienteDto: CreateClienteDto): Promise<Cliente> {
    const cliente = this.clienteRepository.create(createClienteDto);
    return await this.clienteRepository.save(cliente);
  }

  async findAll(): Promise<Cliente[]> {
    const clientes = await this.clienteRepository.find();

    if(!clientes.length) {
      throw new NotFoundException('No se encontraron clientes');
    }

    return clientes;
  }

  async findOne(id: number): Promise<Cliente> {
    const cliente = await this.clienteRepository.findOne({
      where: { id },
    });

    if(!cliente) {
      throw new NotFoundException(`No se encontró cliente con id: ${id}`);
    }

    return cliente;
  }
}
