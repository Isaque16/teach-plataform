import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '~/components/ui/card.tsx'

export default function TeacherCard({ teacher }: Readonly<{ teacher: any }>) {
  return (
      <Card>
        <CardHeader>
          <img src={teacher.user.profile.avatarUrl} alt={`${teacher.firstName} avatar`} />
          <CardTitle>{teacher.firstName} {teacher.lastName}</CardTitle>
        </CardHeader>
        <CardContent>
          <p>{teacher.bio}</p>
          <p>Hourly Rate: ${teacher.hourlyRate}</p>
          <p>Average Rating: {teacher.averageRating}</p>
        </CardContent>
        <CardFooter>
          <p>Subjects: {teacher.subjects.map((subject: any) => subject.name).join(', ')}</p>
          {teacher.avali}
        </CardFooter>
      </Card>
  )
}
