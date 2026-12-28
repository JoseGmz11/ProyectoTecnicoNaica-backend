jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => {},
  getRepositoryToken: (entity: any) => `${entity.name}Repository`,
}));

import { BadRequestException, ConflictException } from '@nestjs/common';
import { MovimientoService } from './movimiento.service';
import { Movimiento, TipoMovimiento } from './entities/movimiento.entity';
import { Factura } from '../factura/entities/factura.entity';

describe('MovimientoService (Reglas 2, 3, 4, 5, 6 y 7)', () => {
  let service: MovimientoService;

  const mockManager = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    delete: jest.fn(),
    update: jest.fn(),
  };

  const mockDataSource = {
    transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    // Reestablecemos el comportamiento por defecto en cada prueba
    mockManager.create.mockImplementation((_, data) => data);
    mockManager.save.mockImplementation(async (entity) => ({
      id: 99,
      ...entity,
    }));
    mockDataSource.transaction.mockImplementation(async (cb) => cb(mockManager));

    service = new MovimientoService(mockDataSource as any);
  });

  // --- REGLA 2: Una factura puede recibir varios abonos ---
  describe('Regla 2: múltiples abonos', () => {
    it('debe permitir registrar varios abonos parciales en una misma factura', async () => {
      const factura = { id: 1, total: 100000 };
      const movimientosActuales: any[] = [];

      mockManager.findOne.mockResolvedValue(factura);
      mockManager.find.mockImplementation(async () => [...movimientosActuales]);
      mockManager.save.mockImplementation(async (data) => {
        const nuevo = { id: movimientosActuales.length + 1, ...data };
        movimientosActuales.push(nuevo);
        return nuevo;
      });

      const abono1 = await service.registrarAbono({ facturaId: 1, monto: 30000 });
      const abono2 = await service.registrarAbono({ facturaId: 1, monto: 20000 });
      const abono3 = await service.registrarAbono({ facturaId: 1, monto: 50000 });

      expect(abono1.tipo).toBe(TipoMovimiento.ABONO);
      expect(abono2.tipo).toBe(TipoMovimiento.ABONO);
      expect(abono3.tipo).toBe(TipoMovimiento.ABONO);
      expect(movimientosActuales).toHaveLength(3);
      expect(abono3.saldo).toBe(0);
    });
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
      expect(resultado.monto).toBe(40000);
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
        .mockResolvedValueOnce({ id: 11, tipo: TipoMovimiento.REVERSO });

      await expect(service.revertirAbono(10)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // --- REGLA 5: Los movimientos no se editan ni se borran ---
  describe('Regla 5: historial inmutable', () => {
    it('al revertir solo inserta un nuevo movimiento sin editar ni borrar', async () => {
      const abonoOriginal = {
        id: 10,
        tipo: TipoMovimiento.ABONO,
        monto: 40000,
        factura: { id: 1, total: 100000 },
      };

      mockManager.findOne
        .mockResolvedValueOnce(abonoOriginal)
        .mockResolvedValueOnce(null);

      await service.revertirAbono(10);

      expect(mockManager.save).toHaveBeenCalledTimes(1);
      expect(mockManager.update).not.toHaveBeenCalled();
      expect(mockManager.delete).not.toHaveBeenCalled();
      expect(mockManager.remove).not.toHaveBeenCalled();
    });

    it('no debe exponer métodos para editar ni eliminar movimientos', () => {
      expect((service as any).update).toBeUndefined();
      expect((service as any).remove).toBeUndefined();
      expect((service as any).delete).toBeUndefined();
    });
  });

  // --- REGLA 6: Cálculo de saldo a partir de total y movimientos ---
  describe('Regla 6: cálculo de saldo', () => {
    it('debe calcular el saldo exacto con abonos y reversos (1000 - 400 - 250 + 400 = 750)', async () => {
      const factura: Partial<Factura> = { id: 1, total: 100000 };
      const movimientos: Partial<Movimiento>[] = [
        { id: 1, tipo: TipoMovimiento.ABONO, monto: 40000 },
        { id: 2, tipo: TipoMovimiento.ABONO, monto: 25000 },
        { id: 3, tipo: TipoMovimiento.REVERSO, monto: 40000 },
      ];

      mockManager.findOne.mockResolvedValueOnce(factura);
      mockManager.find.mockResolvedValueOnce(movimientos);

      // Sobre el saldo de 75000, abonar 10000 debe dejar 65000
      const resultado = await service.registrarAbono({
        facturaId: 1,
        monto: 10000,
      });

      expect(resultado.saldo).toBe(65000);
    });
  });

  // --- REGLA 7: Montos exactos sin errores de redondeo ---
  describe('Regla 7: precisión en centavos', () => {
    it('debe calcular el saldo exacto en centavos sin errores de punto flotante (0.10 + 0.20 = 0.30)', async () => {
      mockManager.findOne.mockResolvedValueOnce({ id: 1, total: '30' });
      mockManager.find.mockResolvedValueOnce([
        { id: 1, tipo: TipoMovimiento.ABONO, monto: '10' },
        { id: 2, tipo: TipoMovimiento.ABONO, monto: '20' },
      ]);

      await expect(
        service.registrarAbono({ facturaId: 1, monto: 1 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('debe rechazar montos con decimales (no enteros en centavos)', async () => {
      await expect(
        service.registrarAbono({ facturaId: 1, monto: 100.5 }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});