import { PrimaryGeneratedColumn, Column, Entity, ManyToOne, OneToMany, JoinColumn, CreateDateColumn, Check } from 'typeorm';
import { Cliente } from '../../cliente/entities/cliente.entity';
import { Movimiento } from '../../movimiento/entities/movimiento.entity';

@Entity({ name: 'facturas' })
@Check( ' "total" > 0 ' )
export class Factura {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: 'varchar', length: 255 })
    concepto!: string;

    @Column({ type: 'bigint' })
    total!: number;

    @ManyToOne(() => Cliente, { nullable: false })
    @JoinColumn({ name: 'cliente_id' })
    cliente!: Cliente;

    @OneToMany(() => Movimiento, (mov) => mov.factura)
    movimientos!: Movimiento[];

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;
}
