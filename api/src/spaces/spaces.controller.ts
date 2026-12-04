import { Controller, Get } from '@nestjs/common';
import { SpacesService } from './spaces.service.js';

@Controller('spaces')
export class SpacesController {
  constructor(private readonly spacesService: SpacesService) {}

  // Public: the booking form needs the list of spaces
  @Get()
  findAll() {
    return this.spacesService.findAll();
  }
}
