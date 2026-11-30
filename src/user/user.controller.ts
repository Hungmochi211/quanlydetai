import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { UserService } from './user.service';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from 'src/auth/auth.guard';

@Controller('user')
@ApiTags('user')
@ApiBearerAuth()
@UseGuards(AuthGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('sreach')
  async checkTaiKhoan(@Query('userkey') userkey: string) {
    return this.userService.checkTaiKhoan(userkey);
  }

  @Get('students')
  async findStudents(@Query('keyword') keyword?: string) {
    return this.userService.findStudents(keyword);
  }

  @Get('getuser/:id')
  async findUserByTk(@Param('id') id: string) {
    return this.userService.findUserByTk(id);
  }

  @Get('roleuser/:role')
  async findUserByRole(@Param('role') role: string) {
    return this.userService.findUserByRole(role);
  }
}
