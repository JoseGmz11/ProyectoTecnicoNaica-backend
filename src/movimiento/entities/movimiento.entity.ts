import { PrimaryGeneratedColumn, Column, Entity, CreateDateColumn, ManyToOne, OneToOne, JoinColumn, Check } from 'typeorm';
import { Factura } from '../../factura/entities/factura.entity';

export enum TipoMovimiento {
  ABONO = 'ABONO',
  REVERSO = 'REVERSO',
}

@Entity({ name: 'movimientos' })
@Check(' "monto" > 0 ')
@Check(`
  ("tipo" = 'ABONO' AND "movimiento_origen_id" IS NULL) OR
  ("tipo" = 'REVERSO' AND "movimiento_origen_id" IS NOT NULL)
`)
export class Movimiento {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type:'enum', enum: TipoMovimiento })
    tipo!: TipoMovimiento;

    @Column({ type:'bigint' })
    monto!: number;

    @ManyToOne(() => Factura, { nullable: false })
    @JoinColumn({ name: 'factura_id' })
    factura!: Factura;

    @OneToOne(() => Movimiento, { nullable: true })
    @JoinColumn({ name: 'movimiento_origen_id' })
    movimientoOrigen!: Movimiento;

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;
}

