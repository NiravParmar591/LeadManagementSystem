import { Request, Response, NextFunction } from "express";
import { ZodType } from "zod";

type Source = "body" | "query" | "params";

export const centralVelidator = <Vtype>(validator: ZodType, source: Source) => (req: Request, res: Response, next: NextFunction) => {
    const data = req[source];
    const result = validator.parse(data);

    console.log(data);
    req.input = { ...req.input, ...result as Vtype };
    next();
};