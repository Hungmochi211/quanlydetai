import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('LoaiMaDeTai')
export class LoaiMaDeTai {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'nvarchar', length: 50, unique: true, nullable: false })
  maLoai!: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  tenLoai!: string;

  @Column({ type: 'nvarchar', length: 500, nullable: true })
  moTa!: string;

  @Column({ type: 'bit', default: 1 })
  kichHoat!: boolean;

  @CreateDateColumn({ type: 'datetime' })
  ngayTao!: Date;

  @UpdateDateColumn({ type: 'datetime' })
  ngayCapNhat!: Date;
}
