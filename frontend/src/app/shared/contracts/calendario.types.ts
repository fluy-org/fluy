export type DiaDaGrade = {
  data: string;
  dia: number;
  total?: number;
  livre?: boolean;
  desabilitado?: boolean;
};

export type GradeDoMes = (DiaDaGrade | null)[];
