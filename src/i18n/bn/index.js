import common from './common'
import nav from './nav'
import publicPages from './public'
import student from './student'
import admin from './admin'
import system from './system'

/** English -> Bangla. Keys are the exact English UI text; `{0}`, `{1}` are placeholders. */
export default { ...common, ...nav, ...publicPages, ...student, ...admin, ...system }
