import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Min } from 'class-validator';

export class CreateBookDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  author!: string;

  @IsString()
  @Matches(/^(?:\d{10}|\d{13})$/, { message: 'isbn must be 10 or 13 digits (no hyphens)' })
  isbn!: string;

  @IsInt()
  @Min(1)
  totalCopies!: number;

  @IsInt()
  @Min(1)
  genreId!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  publishedYear?: number;
}
