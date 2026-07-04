// Convierte entre el formato usado en la interfaz (camelCase)
// y el formato de las tablas de Supabase (snake_case).

const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
const orNull = (v) => (v === "" || v === undefined ? null : v);

export function athleteToDb(a) {
  return {
    id: a.id,
    name: a.name,
    doc_id: a.docId,
    birth_date: orNull(a.birthDate),
    sex: a.sex,
    weight: num(a.weight),
    height: num(a.height),
    belt: a.belt,
    category: a.category,
    join_date: orNull(a.joinDate),
    instructor: a.instructor,
    phone: a.phone,
    email: a.email,
    address: a.address,
    parent_name: a.parentName,
    parent_phone: a.parentPhone,
    medical_notes: a.medicalNotes,
    allergies: a.allergies,
    status: a.status,
    photo_color: a.photoColor,
  };
}
export function dbToAthlete(r) {
  return {
    id: r.id,
    name: r.name || "",
    docId: r.doc_id || "",
    birthDate: r.birth_date || "",
    sex: r.sex || "Masculino",
    weight: r.weight ?? "",
    height: r.height ?? "",
    belt: r.belt || "Blanco",
    category: r.category || "Infantil",
    joinDate: r.join_date || "",
    instructor: r.instructor || "",
    phone: r.phone || "",
    email: r.email || "",
    address: r.address || "",
    parentName: r.parent_name || "",
    parentPhone: r.parent_phone || "",
    medicalNotes: r.medical_notes || "",
    allergies: r.allergies || "",
    status: r.status || "Activo",
    photoColor: r.photo_color || "#C81E3A",
  };
}

export function scheduleToDb(s) {
  return {
    id: s.id,
    group_name: s.groupName,
    instructor: s.instructor,
    day: s.day,
    start_time: s.startTime,
    end_time: s.endTime,
    category: s.category,
    level: s.level,
    max_capacity: num(s.maxCapacity),
    room: s.room,
  };
}
export function dbToSchedule(r) {
  return {
    id: r.id,
    groupName: r.group_name || "",
    instructor: r.instructor || "",
    day: r.day || "Lunes",
    startTime: r.start_time || "",
    endTime: r.end_time || "",
    category: r.category || "Infantil",
    level: r.level || "Principiante",
    maxCapacity: r.max_capacity ?? "",
    room: r.room || "",
  };
}

export function paymentToDb(p) {
  return {
    id: p.id,
    athlete_id: p.athleteId,
    concept: p.concept,
    amount: num(p.amount),
    payment_date: orNull(p.paymentDate),
    due_date: orNull(p.dueDate),
    status: p.status,
  };
}
export function dbToPayment(r) {
  return {
    id: r.id,
    athleteId: r.athlete_id,
    concept: r.concept || "Mensualidad",
    amount: r.amount ?? 0,
    paymentDate: r.payment_date || "",
    dueDate: r.due_date || "",
    status: r.status || "Pendiente",
  };
}

export function attendanceToDb(a) {
  return {
    id: a.id,
    date: a.date,
    time: a.time,
    athlete_id: a.athleteId,
    instructor: a.instructor,
    class: a.class,
    status: a.status,
  };
}
export function dbToAttendance(r) {
  return {
    id: r.id,
    date: r.date,
    time: r.time || "",
    athleteId: r.athlete_id,
    instructor: r.instructor || "",
    class: r.class || "",
    status: r.status || "Presente",
  };
}
