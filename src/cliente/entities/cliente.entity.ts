import { PrimaryGeneratedColumn, Column, Entity } from 'typeorm';

@Entity({ name: 'clientes' })
export class Cliente {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: 'varchar', length: 100 })
    nombre!: string;

    @Column({ type: 'varchar', length: 10, nullable: true })
    telefono!: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    correo!: string;
}
