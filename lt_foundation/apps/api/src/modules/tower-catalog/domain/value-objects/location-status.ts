// Status da locação (RN-212): o seed teórico (terreno plano, Tab. Alt. Torres) é
// THEORETICAL; só após o recálculo com dados de campo passa a RECALCULATED_WITH_FIELD.
// A emissão exige RECALCULATED_WITH_FIELD quando há campo disponível (RN-209/RN-212).
export type LocationStatus = "THEORETICAL" | "RECALCULATED_WITH_FIELD";
