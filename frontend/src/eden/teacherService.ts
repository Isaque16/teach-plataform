import eden from '~/eden/index.ts'

export function getAllTeachers() {
    return eden.api.teachers.get({
      query: {
        cursor: 1,
        limit: 10,
      }
    })
}

export function getTeacherById(teacherId: string) {
    return eden.api.teachers({ id: teacherId }).get()
}
