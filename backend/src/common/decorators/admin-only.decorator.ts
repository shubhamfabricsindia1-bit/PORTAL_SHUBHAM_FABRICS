import { applyDecorators, UseGuards } from '@nestjs/common';
import { ADMIN_DEPARTMENT, DepartmentsGuard } from '../guards/departments.guard';
import { Departments } from './departments.decorator';

/**
 * Administration department only. For handlers on controllers whose role/permission guards let a
 * handler through when it declares nothing: since roles were removed, that meant any signed-in user.
 * Runs after the controller's JwtAuthGuard, which loads the user from the database.
 */
export const AdminOnly = () => applyDecorators(UseGuards(DepartmentsGuard), Departments(ADMIN_DEPARTMENT));
