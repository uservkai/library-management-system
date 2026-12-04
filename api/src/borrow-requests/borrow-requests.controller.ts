import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { BorrowRequestsService } from './borrow-requests.service.js';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto.js';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto.js';

type AuthedRequest = { user: { id: number } };

@UseGuards(JwtAuthGuard)
@Controller('borrow-requests')
export class BorrowRequestsController {
  constructor(private readonly borrowRequestsService: BorrowRequestsService) {}

  // Any logged-in user: request the books in their reading list
  @Post()
  create(@Req() req: AuthedRequest, @Body() dto: CreateBorrowRequestDto) {
    return this.borrowRequestsService.create(req.user.id, dto);
  }

  // Must stay above ':id' routes so "mine" is not read as an id
  @Get('mine')
  findMine(@Req() req: AuthedRequest) {
    return this.borrowRequestsService.findMine(req.user.id);
  }

  @UseGuards(RolesGuard)
  @Roles('LIBRARIAN')
  @Get()
  findAll(@Query('status') status?: string) {
    return this.borrowRequestsService.findAll(status);
  }

  @UseGuards(RolesGuard)
  @Roles('LIBRARIAN')
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBorrowRequestDto) {
    return this.borrowRequestsService.update(id, dto);
  }
}
