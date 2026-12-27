import { Controller, Get, Post, Body, Patch, Param, Delete, ParseIntPipe } from '@nestjs/common';
import { MovimientoService } from './movimiento.service';
import { CreateMovimientoDto } from './dto/create-movimiento.dto';

@Controller('movimiento')
export class MovimientoController {
  constructor(private readonly movimientoService: MovimientoService) {}

  @Post('abono')
  registrarAbono(@Body() createMovimientoDto: CreateMovimientoDto) {
    return this.movimientoService.registrarAbono(createMovimientoDto);
  }

  @Post(':id/reverso')
  revertirAbono(@Param('id', ParseIntPipe) id: number) {
    return this.movimientoService.revertirAbono(id);
  }
}
