import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { MovimientoService } from './movimiento.service';
import { Movimiento, TipoMovimiento } from './entities/movimiento.entity';
import { Factura } from '../factura/entities/factura.entity';

describe('MovimientoService (Reglas 3, 4 y 6)', () => {
  let service: MovimientoService;

  // Simulamos los métodos de EntityManager que usa la transacción
  const mockManager = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((_, data) => data),
    save: jest.fn(async (entity) => ({ id: 99, ...entity })),
  };

  const mockDataSource = {
    transaction: jest.fn(async (cb) => cb(mockManager)),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovimientoService,
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<MovimientoService>(MovimientoService);
  });

  // --- REGLA 3: Abono > 0 y no supera el saldo ---
  describe('Regla 3: registrarAbono', () => {
    it('debe rechazar un abono igual a 0 o negativo', async () => {
      await expect(
        service.registrarAbono({ facturaId: 1, monto: 0 }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.registrarAbono({ facturaId: 1, monto: -500 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar un abono que supere el saldo actual', async () => {
      mockManager.findOne.mockResolvedValueOnce({ id: 1, total: 100000 });
      mockManager.find.mockResolvedValueOnce([
        { id: 1, tipo: TipoMovimiento.ABONO, monto: 60000 },
      ]); // Saldo actual: 40000

      await expect(
        service.registrarAbono({ facturaId: 1, monto: 50000 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe registrar un abono válido y restarlo del saldo', async () => {
      mockManager.findOne.mockResolvedValueOnce({ id: 1, total: 100000 });
      mockManager.find.mockResolvedValueOnce([]); // Saldo actual: 100000

      const resultado = await service.registrarAbono({
        facturaId: 1,
        monto: 40000,
      });

      expect(resultado.tipo).toBe(TipoMovimiento.ABONO);
      expect(resultado.monto).toBe(40000);
      expect(resultado.saldo).toBe(60000);
    });
  });

  // --- REGLA 4: Reverso único y por monto completo ---
  describe('Regla 4: revertirAbono', () => {
    it('debe revertir un abono por su monto completo referenciando al original', async () => {
      const abonoOriginal = {
        id: 10,
        tipo: TipoMovimiento.ABONO,
        monto: 40000,
        factura: { id: 1, total: 100000 },
      };

      mockManager.findOne
        .mockResolvedValueOnce(abonoOriginal) // Encuentra el abono original
        .mockResolvedValueOnce(null); // No existe reverso previo

      const resultado = await service.revertirAbono(10);

      expect(resultado.tipo).toBe(TipoMovimiento.REVERSO);
      expect(resultado.monto).toBe(40000); // Monto completo
      expect(resultado.movimientoOrigen).toEqual(abonoOriginal);
    });

    it('debe rechazar revertir un abono que ya fue revertido (ConflictException)', async () => {
      mockManager.findOne
        .mockResolvedValueOnce({
          id: 10,
          tipo: TipoMovimiento.ABONO,
          monto: 40000,
          factura: { id: 1, total: 100000 },
        })
        .mockResolvedValueOnce({ id: 11, tipo: TipoMovimiento.REVERSO }); // Ya existe reverso

      await expect(service.revertirAbono(10)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // --- REGLA 6: Cálculo de saldo a partir de total y movimientos ---
  describe('Regla 6: cálculo de saldo', () => {
    it('debe calcular el saldo exacto con abonos y reversos (ejemplo: 1000 - 400 - 250 + 400 = 750)', async () => {
      const factura: Partial<Factura> = { id: 1, total: 100000 };
      const movimientos: Partial<Movimiento>[] = [
        { id: 1, tipo: TipoMovimiento.ABONO, monto: 40000 },
        { id: 2, tipo: TipoMovimiento.ABONO, monto: 25000 },
        { id: 3, tipo: TipoMovimiento.REVERSO, monto: 40000 },
      ];

      mockManager.findOne.mockResolvedValueOnce(factura);
      mockManager.find.mockResolvedValueOnce(movimientos);

      // Si intentamos abonar 10000 sobre el saldo de 75000, el nuevo saldo debe ser 65000
      const resultado = await service.registrarAbono({
        facturaId: 1,
        monto: 10000,
      });

      expect(resultado.saldo).toBe(65000);
    });
  });
});