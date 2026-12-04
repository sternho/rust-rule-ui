import type { Evaluation, RuleSetDefinition, RuleSetInfo } from '../api'

// Captured from rust-rule-engine running its sample config/rules.yaml.
export const ruleSetList: RuleSetInfo[] = [
  {
    "name": "loan_approval",
    "description": "Decide a loan application",
    "timeout_ms": 5000,
    "entry": [
      "eligibility",
      "credit_grade"
    ],
    "rules": [
      "eligibility",
      "ineligible_reason",
      "credit_grade",
      "max_amount_a",
      "income_check",
      "require_guarantor",
      "max_amount_b"
    ]
  },
  {
    "name": "shipping_fee",
    "timeout_ms": 30000,
    "entry": [
      "fee"
    ],
    "rules": [
      "fee"
    ]
  }
]

export const loanApproval: RuleSetDefinition = {
  "name": "loan_approval",
  "description": "Decide a loan application",
  "timeout_ms": 5000,
  "entry": [
    "eligibility",
    "credit_grade"
  ],
  "order": [
    "eligibility",
    "credit_grade",
    "ineligible_reason",
    "max_amount_a",
    "income_check",
    "max_amount_b",
    "require_guarantor"
  ],
  "rules": {
    "eligibility": {
      "type": "match",
      "params": {
        "all": [
          {
            "field": "applicant.age",
            "op": "gte",
            "value": 18
          },
          {
            "field": "applicant.country",
            "op": "in",
            "value": [
              "HK",
              "SG"
            ]
          }
        ]
      },
      "branches": {
        "false": [
          "ineligible_reason"
        ]
      }
    },
    "ineligible_reason": {
      "type": "constant",
      "params": {
        "value": "not_eligible"
      }
    },
    "credit_grade": {
      "type": "range",
      "params": {
        "field": "applicant.credit_score",
        "bands": [
          {
            "min": 750,
            "value": "A"
          },
          {
            "min": 650,
            "max": 750,
            "value": "B"
          },
          {
            "max": 650,
            "value": "C"
          }
        ]
      },
      "branches": {
        "A": [
          "max_amount_a"
        ],
        "B": [
          "income_check",
          "max_amount_b"
        ]
      }
    },
    "max_amount_a": {
      "type": "constant",
      "params": {
        "value": 500000
      }
    },
    "income_check": {
      "type": "compare",
      "when": [
        {
          "field": "applicant.employed",
          "op": "eq",
          "value": true
        }
      ],
      "params": {
        "field": "applicant.monthly_income",
        "op": "gte",
        "value": 20000,
        "then": "income_ok",
        "else": "income_low"
      },
      "branches": {
        "income_low": [
          "require_guarantor"
        ]
      }
    },
    "require_guarantor": {
      "type": "constant",
      "params": {
        "value": true
      }
    },
    "max_amount_b": {
      "type": "lookup",
      "params": {
        "field": "loan_type",
        "table": {
          "personal": 100000,
          "mortgage": 300000
        },
        "default": 50000
      }
    }
  },
  "edges": [
    {
      "from": "eligibility",
      "to": "ineligible_reason",
      "branch": "false"
    },
    {
      "from": "credit_grade",
      "to": "max_amount_a",
      "branch": "A"
    },
    {
      "from": "credit_grade",
      "to": "income_check",
      "branch": "B"
    },
    {
      "from": "credit_grade",
      "to": "max_amount_b",
      "branch": "B"
    },
    {
      "from": "income_check",
      "to": "require_guarantor",
      "branch": "income_low"
    }
  ]
}

export const shippingFee: RuleSetDefinition = {
  "name": "shipping_fee",
  "timeout_ms": 30000,
  "entry": [
    "fee"
  ],
  "order": [
    "fee"
  ],
  "rules": {
    "fee": {
      "type": "lookup",
      "params": {
        "field": "region",
        "table": {
          "local": 0,
          "asia": 80,
          "other": 200
        }
      }
    }
  },
  "edges": []
}

/** applicant with credit score 700, employed, low income: three levels deep. */
export const evaluationOk: Evaluation = {
  "status": 200,
  "rule_set": "loan_approval",
  "results": [
    {
      "rule": "eligibility",
      "path": [
        "eligibility"
      ],
      "value": true
    },
    {
      "rule": "require_guarantor",
      "path": [
        "credit_grade",
        "income_check",
        "require_guarantor"
      ],
      "value": true
    },
    {
      "rule": "max_amount_b",
      "path": [
        "credit_grade",
        "max_amount_b"
      ],
      "value": 300000
    }
  ],
  "trace": {
    "started_at_unix_ms": 1796363705689,
    "duration_ms": 1.579,
    "steps": [
      {
        "rule": "eligibility",
        "type": "match",
        "path": [
          "eligibility"
        ],
        "status": "ok",
        "start_ms": 0.257,
        "duration_ms": 0.342,
        "value": true,
        "outcome": "result",
        "logs": [
          {
            "level": "info",
            "message": "all: applicant.age gte 18 -> true (actual: 30)",
            "at_ms": 0.485
          },
          {
            "level": "info",
            "message": "all: applicant.country in [\"HK\",\"SG\"] -> true (actual: \"HK\")",
            "at_ms": 0.583
          }
        ]
      },
      {
        "rule": "credit_grade",
        "type": "range",
        "path": [
          "credit_grade"
        ],
        "status": "ok",
        "start_ms": 0.653,
        "duration_ms": 0.195,
        "value": "B",
        "outcome": "sub_rules",
        "branch": "B",
        "sub_rules": [
          "income_check",
          "max_amount_b"
        ],
        "logs": [
          {
            "level": "info",
            "message": "applicant.credit_score = 700 -> B",
            "at_ms": 0.838
          }
        ]
      },
      {
        "rule": "income_check",
        "type": "compare",
        "path": [
          "credit_grade",
          "income_check"
        ],
        "status": "ok",
        "start_ms": 0.887,
        "duration_ms": 0.058,
        "value": "income_low",
        "outcome": "sub_rules",
        "branch": "income_low",
        "sub_rules": [
          "require_guarantor"
        ],
        "logs": [
          {
            "level": "info",
            "message": "applicant.monthly_income gte 20000 -> false (actual: 15000)",
            "at_ms": 0.941
          }
        ]
      },
      {
        "rule": "require_guarantor",
        "type": "constant",
        "path": [
          "credit_grade",
          "income_check",
          "require_guarantor"
        ],
        "status": "ok",
        "start_ms": 0.959,
        "duration_ms": 0.02,
        "value": true,
        "outcome": "result"
      },
      {
        "rule": "max_amount_b",
        "type": "lookup",
        "path": [
          "credit_grade",
          "max_amount_b"
        ],
        "status": "ok",
        "start_ms": 1.056,
        "duration_ms": 0.394,
        "value": 300000,
        "outcome": "result",
        "logs": [
          {
            "level": "info",
            "message": "loan_type = mortgage -> 300000",
            "at_ms": 1.438
          }
        ]
      }
    ]
  }
}

/** credit_score missing: credit_grade fails after eligibility gave its result. */
export const evaluationFailed: Evaluation = {
  "status": 500,
  "rule_set": "loan_approval",
  "error": "rule `credit_grade` failed: field `applicant.credit_score` is missing",
  "results": [
    {
      "rule": "eligibility",
      "path": [
        "eligibility"
      ],
      "value": true
    }
  ],
  "trace": {
    "started_at_unix_ms": 1796363705716,
    "duration_ms": 5.843,
    "steps": [
      {
        "rule": "eligibility",
        "type": "match",
        "path": [
          "eligibility"
        ],
        "status": "ok",
        "start_ms": 0.173,
        "duration_ms": 0.302,
        "value": true,
        "outcome": "result",
        "logs": [
          {
            "level": "info",
            "message": "all: applicant.age gte 18 -> true (actual: 20)",
            "at_ms": 0.372
          },
          {
            "level": "info",
            "message": "all: applicant.country in [\"HK\",\"SG\"] -> true (actual: \"SG\")",
            "at_ms": 0.459
          }
        ]
      },
      {
        "rule": "credit_grade",
        "type": "range",
        "path": [
          "credit_grade"
        ],
        "status": "failed",
        "start_ms": 0.533,
        "duration_ms": 5.106,
        "error": "rule `credit_grade` failed: field `applicant.credit_score` is missing"
      }
    ]
  }
}
