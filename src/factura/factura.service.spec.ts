jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => {},
  getRepositoryToken: (entity: any) => `${entity.name}Repository`,
}));

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FacturaService } from './factura.service';

describe('FacturaService - Regla 1', () => {
  let service: FacturaService;

  const facturaRepoMock = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
  };

  const clienteRepoMock = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    service = new FacturaService(facturaRepoMock as any, clienteRepoMock as any);
  });

  it('debe crear una factura válida con cliente, concepto y total mayor a cero', async () => {
    const cliente = { id: 1, nombre: 'Juan Pérez' };
    const dto = { clienteId: 1, concepto: 'Servicio web', total: 100000 }; // $1,000.00
    const facturaGuardada = { id: 10, ...dto, cliente };

    clienteRepoMock.findOne.mockResolvedValue(cliente);
    facturaRepoMock.create.mockReturnValue(facturaGuardada);
    facturaRepoMock.save.mockResolvedValue(facturaGuardada);

    const resultado = await service.create(dto);

    expect(resultado.cliente).toBeDefined();
    expect(resultado.concepto).toBe('Servicio web');
    expect(Number(resultado.total)).toBeGreaterThan(0);
    expect(facturaRepoMock.save).toHaveBeenCalledTimes(1);
  });

  it('debe rechazar crear una factura si el cliente no existe', async () => {
    clienteRepoMock.findOne.mockResolvedValue(null);

    await expect(
      service.create({ clienteId: 999, concepto: 'Servicio', total: 50000 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('debe rechazar crear una factura con total igual o menor a cero', async () => {
    clienteRepoMock.findOne.mockResolvedValue({ id: 1 });

    await expect(
      service.create({ clienteId: 1, concepto: 'Inválida', total: 0 }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create({ clienteId: 1, concepto: 'Negativa', total: -1000 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('no debe exponer un método para modificar el total de una factura', () => {
    expect((service as any).update).toBeUndefined();
    expect((service as any).actualizarTotal).toBeUndefined();
  });
});